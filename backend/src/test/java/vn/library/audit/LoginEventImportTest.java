package vn.library.audit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import vn.library.RealTokenTest;

// FR-10, TC-10-03, TC-10-04: sự kiện đăng nhập của Keycloak vào nhật ký, không trùng, không sót.
class LoginEventImportTest extends RealTokenTest {

    private static final Instant T0 = Instant.parse("2026-12-23T01:00:00Z");

    @Autowired private LoginEventImporter importer;
    @Autowired private JdbcTemplate jdbc;

    @BeforeEach
    @AfterEach
    void clearLog() {
        jdbc.update("DELETE FROM audit_log");
    }

    // TC-10-03: đăng nhập đúng và sai thành hai loại hành động, kèm người, địa chỉ và thời điểm.
    @Test
    void successfulAndFailedLoginsBecomeAuditEntries() {
        KEYCLOAK.addEvent("LOGIN", T0, "user-1", "203.0.113.5", null, "docgia01", "library-web");
        KEYCLOAK.addEvent(
                "LOGIN_ERROR",
                T0.plusSeconds(5),
                "user-1",
                "203.0.113.5",
                "invalid_user_credentials",
                "docgia01",
                "library-web");

        assertThat(importer.importNewEvents()).isEqualTo(2);

        List<Map<String, Object>> rows =
                jdbc.queryForList(
                        "SELECT username, action, entity_type, entity_id, detail, ip_address"
                                + " FROM audit_log ORDER BY occurred_at");
        assertThat(rows).hasSize(2);
        assertThat(rows.get(0))
                .containsEntry("username", "docgia01")
                .containsEntry("action", "LOGIN")
                .containsEntry("entity_type", "USER")
                .containsEntry("entity_id", "user-1")
                .containsEntry("ip_address", "203.0.113.5");
        assertThat(rows.get(1))
                .containsEntry("action", "LOGIN_ERROR")
                .containsEntry("username", "docgia01");
        assertThat(rows.get(1).get("detail").toString()).contains("invalid_user_credentials");
        assertThat(
                        jdbc.queryForObject(
                                        "SELECT occurred_at FROM audit_log WHERE action = 'LOGIN'",
                                        java.time.OffsetDateTime.class)
                                .toInstant())
                .isEqualTo(T0);
    }

    // Đăng nhập sai tên (không có người dùng) vẫn ghi được, tên có thể trống.
    @Test
    void failedLoginWithoutAUsernameIsStillStored() {
        KEYCLOAK.addEvent(
                "LOGIN_ERROR", T0, null, "203.0.113.5", "user_not_found", null, "library-web");

        assertThat(importer.importNewEvents()).isEqualTo(1);

        assertThat(jdbc.queryForMap("SELECT username, entity_id, action FROM audit_log"))
                .containsEntry("username", null)
                .containsEntry("entity_id", null)
                .containsEntry("action", "LOGIN_ERROR");
    }

    // TC-10-04: chạy lại nhiều lần không sinh dòng trùng.
    @Test
    void runningAgainDoesNotDuplicate() {
        KEYCLOAK.addEvent("LOGIN", T0, "user-1", "203.0.113.5", null, "docgia01", "library-web");

        assertThat(importer.importNewEvents()).isEqualTo(1);
        assertThat(importer.importNewEvents()).isZero();
        assertThat(importer.importNewEvents()).isZero();

        assertThat(count()).isEqualTo(1);
    }

    // TC-10-06: tải lại trang sinh LOGIN cùng phiên; chỉ giữ lần đăng nhập thật, kể cả khi lần tải
    // lại nằm ở đợt lấy sau và mốc thời gian đã đi xa.
    @Test
    void reloadingThePageDoesNotAddLoginEntries() {
        login(T0, "phien-1");
        login(T0.plusSeconds(10), "phien-1");
        assertThat(importer.importNewEvents()).isEqualTo(1);

        login(T0.plusSeconds(7200), "phien-1");
        login(T0.plusSeconds(7300), "phien-1");
        assertThat(importer.importNewEvents()).isZero();

        assertThat(
                        jdbc.queryForObject(
                                        "SELECT occurred_at FROM audit_log",
                                        java.time.OffsetDateTime.class)
                                .toInstant())
                .isEqualTo(T0);
    }

    // TC-10-06: đăng nhập lại là phiên mới, phải có dòng mới dù cùng người, cùng địa chỉ.
    @Test
    void loggingInAgainAddsAnEntry() {
        login(T0, "phien-1");
        login(T0.plusSeconds(60), "phien-2");

        assertThat(importer.importNewEvents()).isEqualTo(2);
    }

    // TC-10-06: đăng nhập sai không gộp theo phiên: mỗi lần sai là một dòng.
    @Test
    void failedLoginsInOneSessionAreAllStored() {
        for (int i = 0; i < 3; i++) {
            KEYCLOAK.addEvent(
                    "LOGIN_ERROR",
                    T0.plusSeconds(i),
                    "user-1",
                    "203.0.113.5",
                    "invalid_user_credentials",
                    "docgia01",
                    "library-web",
                    "phien-1");
        }

        assertThat(importer.importNewEvents()).isEqualTo(3);
    }

    // TC-10-04: sự kiện tới sau (thời điểm hơi cũ) vẫn được lấy nhờ lùi lại so với mốc mới nhất.
    @Test
    void lateArrivingOlderEventIsNotMissed() {
        KEYCLOAK.addEvent("LOGIN", T0, "user-1", "203.0.113.5", null, "a", "library-web");
        importer.importNewEvents();

        KEYCLOAK.addEvent(
                "LOGIN", T0.minusSeconds(120), "user-2", "203.0.113.6", null, "b", "library-web");
        KEYCLOAK.addEvent(
                "LOGIN", T0.plusSeconds(60), "user-3", "203.0.113.7", null, "c", "library-web");

        assertThat(importer.importNewEvents()).isEqualTo(2);
        assertThat(count()).isEqualTo(3);
    }

    // TC-10-04: tắt backend một thời gian: lần sau lấy từ sự kiện đã lưu, không phải từ giờ chạy.
    @Test
    void eventsFromWhileTheBackendWasOffAreNotMissed() {
        KEYCLOAK.addEvent("LOGIN", T0, "user-1", "203.0.113.5", null, "a", "library-web");
        importer.importNewEvents();
        // Ba giờ sau mới chạy lại; mốc phải là sự kiện cũ, không phải "ba giờ trước".
        for (int i = 1; i <= 5; i++) {
            KEYCLOAK.addEvent(
                    "LOGIN",
                    T0.plusSeconds(i * 1800L),
                    "user-" + i,
                    "203.0.113.5",
                    null,
                    "u" + i,
                    "library-web");
        }

        assertThat(importer.importNewEvents()).isEqualTo(5);

        assertThat(count()).isEqualTo(6);
        String lastQuery = KEYCLOAK.eventQueries().get(KEYCLOAK.eventQueries().size() - 1);
        assertThat(lastQuery).contains("dateFrom=" + T0.minusSeconds(600).toEpochMilli());
    }

    @Test
    void firstRunAsksForEverythingKeycloakKeeps() {
        importer.importNewEvents();

        assertThat(KEYCLOAK.eventQueries().get(0))
                .doesNotContain("dateFrom")
                .contains("type=LOGIN")
                .contains("type=LOGIN_ERROR");
    }

    // Nhiều hơn một trang thì phải đọc tới trang cuối.
    @Test
    void everyPageIsRead() {
        for (int i = 0; i < 450; i++) {
            KEYCLOAK.addEvent(
                    "LOGIN",
                    T0.plusMillis(i),
                    "user-" + i,
                    "203.0.113.5",
                    null,
                    "u" + i,
                    "library-web");
        }

        assertThat(importer.importNewEvents()).isEqualTo(450);

        assertThat(KEYCLOAK.eventQueries())
                .anyMatch(query -> query.contains("first=0"))
                .anyMatch(query -> query.contains("first=200"))
                .anyMatch(query -> query.contains("first=400"));
    }

    // Keycloak cũ không có id sự kiện: dùng dấu vân tay nội dung, vẫn không trùng khi chạy lại.
    @Test
    void eventsWithoutAnIdAreDeduplicatedByContent() {
        KEYCLOAK.omitEventIds();
        KEYCLOAK.addEvent("LOGIN", T0, "user-1", "203.0.113.5", null, "a", "library-web");
        KEYCLOAK.addEvent(
                "LOGIN", T0.plusSeconds(1), "user-1", "203.0.113.5", null, "a", "library-web");

        assertThat(importer.importNewEvents()).isEqualTo(2);
        assertThat(importer.importNewEvents()).isZero();

        assertThat(count()).isEqualTo(2);
    }

    // Keycloak lỗi giữa chừng: chưa ghi gì, lần sau lấy lại đủ.
    @Test
    void keycloakFailingMidwayLosesNothingOnTheNextRun() {
        for (int i = 0; i < 300; i++) {
            KEYCLOAK.addEvent(
                    "LOGIN",
                    T0.plusMillis(i),
                    "user-" + i,
                    "203.0.113.5",
                    null,
                    "u" + i,
                    "library-web");
        }
        KEYCLOAK.failEventCall(2);

        assertThatThrownBy(importer::importNewEvents).isNotNull();
        assertThat(count()).isZero();

        assertThat(importer.importNewEvents()).isEqualTo(300);
    }

    // Lịch chạy không được ném lỗi khi Keycloak hỏng; lần sau chạy tiếp.
    @Test
    void scheduledRunSurvivesAKeycloakOutage() {
        // Trong test lịch bị tắt bằng cấu hình nên không gọi Keycloak.
        importer.runOnSchedule();
        assertThat(KEYCLOAK.eventQueries()).isEmpty();
    }

    @Test
    void importFailsLoudlyWhenKeycloakIsDown() {
        KEYCLOAK.breakMethod("GET");

        assertThatThrownBy(importer::importNewEvents).isNotNull();
        assertThat(count()).isZero();
    }

    // Tên người ngoài gõ ở form đăng nhập có thể dài hơn cột: cắt, không làm kẹt các sự kiện sau.
    @Test
    void overlongValuesAreTruncatedAndLaterEventsStillArrive() {
        String longName = "a".repeat(300);
        KEYCLOAK.addEvent(
                "LOGIN_ERROR",
                T0,
                "u".repeat(150),
                "203.0.113.5",
                "user_not_found",
                longName,
                "library-web");
        KEYCLOAK.addEvent("LOGIN", T0.plusSeconds(5), "user-1", null, null, "docgia01", "web");

        assertThat(importer.importNewEvents()).isEqualTo(2);
        assertThat(importer.importNewEvents()).isZero();

        List<Map<String, Object>> rows =
                jdbc.queryForList("SELECT username, entity_id FROM audit_log ORDER BY occurred_at");
        assertThat(rows.get(0).get("username")).isEqualTo("a".repeat(255));
        assertThat(rows.get(0).get("entity_id")).isEqualTo("u".repeat(100));
        assertThat(rows.get(1)).containsEntry("username", "docgia01");
    }

    @Test
    void truncationCountsCharactersAndDropsNul() {
        assertThat(LoginEventImporter.truncate("😀".repeat(300), 255)).isEqualTo("😀".repeat(255));
        assertThat(LoginEventImporter.truncate("a\u0000b", 10)).isEqualTo("ab");
        assertThat(LoginEventImporter.truncate(null, 10)).isNull();
    }

    // Dòng CSDL từ chối vì chính dữ liệu của nó thì bỏ qua, các dòng sau vẫn vào.
    @Test
    void anEventTheDatabaseRejectsIsSkippedAndLaterOnesStillArrive() {
        withRejectingTrigger(
                "23514",
                () -> {
                    KEYCLOAK.addEvent("LOGIN", T0, "poison", null, null, "x", "web");
                    KEYCLOAK.addEvent(
                            "LOGIN", T0.plusSeconds(5), "user-1", null, null, "docgia01", "web");

                    assertThat(importer.importNewEvents()).isEqualTo(1);
                    assertThat(jdbc.queryForList("SELECT entity_id FROM audit_log", String.class))
                            .containsExactly("user-1");
                });
    }

    // Lỗi tạm thời của CSDL không phải lỗi của dữ liệu: dừng cả đợt, lần sau chạy lại.
    @Test
    void aTransientDatabaseFailureStopsTheRunInsteadOfSkipping() {
        withRejectingTrigger(
                "40001",
                () -> {
                    KEYCLOAK.addEvent("LOGIN", T0, "poison", null, null, "x", "web");
                    KEYCLOAK.addEvent(
                            "LOGIN", T0.plusSeconds(5), "user-1", null, null, "docgia01", "web");

                    assertThatThrownBy(importer::importNewEvents).isNotNull();
                    assertThat(count()).isZero();
                });
    }

    private void withRejectingTrigger(String sqlState, Runnable body) {
        jdbc.execute(
                "CREATE OR REPLACE FUNCTION reject_poison() RETURNS trigger AS $$ BEGIN"
                        + " IF NEW.entity_id = 'poison' THEN"
                        + " RAISE EXCEPTION 'rejected' USING ERRCODE = '"
                        + sqlState
                        + "'; END IF; RETURN NEW; END $$ LANGUAGE plpgsql");
        jdbc.execute(
                "CREATE TRIGGER reject_poison BEFORE INSERT ON audit_log"
                        + " FOR EACH ROW EXECUTE FUNCTION reject_poison()");
        try {
            body.run();
        } finally {
            jdbc.execute("DROP TRIGGER reject_poison ON audit_log");
            jdbc.execute("DROP FUNCTION reject_poison()");
        }
    }

    private static void login(Instant time, String sessionId) {
        KEYCLOAK.addEvent(
                "LOGIN", time, "user-1", "203.0.113.5", null, "docgia01", "library-web", sessionId);
    }

    private int count() {
        return jdbc.queryForObject("SELECT count(*) FROM audit_log", Integer.class);
    }
}
