package vn.library.reader;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.Connection;
import java.sql.Statement;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import javax.sql.DataSource;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.ResultActions;
import vn.library.RealTokenTest;

/** FR-23: độc giả tự sửa họ tên, điện thoại. */
class ProfileUpdateTest extends RealTokenTest {

    private static final String DOMAIN = "@profile.test";

    @Autowired private JdbcTemplate jdbc;
    @Autowired private DataSource dataSource;

    private final UUID userId = UUID.randomUUID();
    private final String token =
            sign(
                    claims("READER")
                            .subject(userId.toString())
                            .claim("preferred_username", "docgia01"));
    private long readerId;

    @BeforeEach
    void createReader() {
        removeData();
        readerId = insertReader(userId, "toi" + DOMAIN, "DG900001");
    }

    @AfterEach
    void removeData() {
        jdbc.update("DELETE FROM reader WHERE email LIKE ?", "%" + DOMAIN);
        jdbc.update("DELETE FROM audit_log");
    }

    private long insertReader(UUID keycloakUserId, String email, String cardNumber) {
        return jdbc.queryForObject(
                "INSERT INTO reader (keycloak_user_id, card_number, full_name, email, type,"
                        + " card_expiry_date, status) VALUES (?, ?, 'Nguyễn An', ?, 'STUDENT',"
                        + " '2027-12-31', 'ACTIVE') RETURNING id",
                Long.class,
                keycloakUserId,
                cardNumber,
                email);
    }

    private ResultActions update(String body) throws Exception {
        return mockMvc.perform(
                withToken(put("/api/me/profile"), token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body));
    }

    private String row(long id) {
        return jdbc.queryForObject(
                "SELECT concat_ws('|', full_name, coalesce(phone, '-'), email, type,"
                        + " card_expiry_date, status, card_number) FROM reader WHERE id = ?",
                String.class,
                id);
    }

    private List<String> auditRows() {
        return jdbc.queryForList(
                "SELECT username || ' ' || action || ' ' || entity_type || ' ' || entity_id"
                        + " FROM audit_log",
                String.class);
    }

    // FR-23, FR-10: sửa được họ tên, điện thoại; ghi nhật ký UPDATE.
    @Test
    void updatesNameAndPhone() throws Exception {
        update("{\"fullName\":\"  Trần Thị Bình \",\"phone\":\" 0901234567 \"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(readerId))
                .andExpect(jsonPath("$.fullName").value("Trần Thị Bình"))
                .andExpect(jsonPath("$.phone").value("0901234567"))
                .andExpect(jsonPath("$.cardNumber").value("DG900001"));

        assertThat(row(readerId))
                .isEqualTo(
                        "Trần Thị Bình|0901234567|toi@profile.test|STUDENT|2027-12-31|ACTIVE"
                                + "|DG900001");
        assertThat(auditRows()).containsExactly("docgia01 UPDATE READER DG900001");

        update("{\"fullName\":\"Trần Thị Bình\",\"phone\":\"  \"}")
                .andExpect(jsonPath("$.phone").value((Object) null));
    }

    @Test
    void writesNoAuditRowWhenNothingChanges() throws Exception {
        update("{\"fullName\":\" Nguyễn An \",\"phone\":null}").andExpect(status().isOk());

        assertThat(auditRows()).isEmpty();
    }

    // FR-23, NFR-05: không tự sửa loại, hạn, trạng thái thẻ; không trỏ được sang hồ sơ người khác.
    @Test
    void ignoresEveryOtherFieldAndOtherReaders() throws Exception {
        long other = insertReader(UUID.randomUUID(), "khac" + DOMAIN, "DG900002");

        update(
                        "{\"fullName\":\"Tên mới\",\"email\":\"moi@profile.test\","
                                + "\"type\":\"LECTURER\",\"status\":\"LOCKED\","
                                + "\"cardExpiryDate\":\"2099-01-01\",\"cardNumber\":\"DG999999\","
                                + "\"readerId\":"
                                + other
                                + ",\"id\":"
                                + other
                                + "}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(readerId));

        assertThat(row(readerId))
                .isEqualTo("Tên mới|-|toi@profile.test|STUDENT|2027-12-31|ACTIVE|DG900001");
        assertThat(row(other))
                .isEqualTo("Nguyễn An|-|khac@profile.test|STUDENT|2027-12-31|ACTIVE|DG900002");
    }

    @Test
    void accountWithoutAProfileGetsNotFound() throws Exception {
        jdbc.update("DELETE FROM reader WHERE id = ?", readerId);

        update("{\"fullName\":\"Ai Đó\"}")
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));

        assertThat(auditRows()).isEmpty();
    }

    // FR-23: cùng giới hạn với khi thủ thư lập, sửa thẻ (FR-21), báo theo từng trường.
    @ParameterizedTest
    @CsvSource({
        "fullName, 0, 1",
        "fullName, 256, 1",
        "phone, 1, 21",
    })
    void rejectsInvalidValuesByField(String field, int nameLength, int phoneLength)
            throws Exception {
        update(
                        "{\"fullName\":\""
                                + "a".repeat(nameLength)
                                + "\",\"phone\":\""
                                + "1".repeat(phoneLength)
                                + "\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[0].field").value(field));

        assertThat(row(readerId)).startsWith("Nguyễn An|-|");
    }

    // NFR-10: thủ thư đang đổi email và khóa thẻ; độc giả lưu cùng lúc phải chờ, không ghi đè.
    @Test
    void doesNotOverwriteAConcurrentChangeByTheLibrarian() throws Exception {
        try (Connection librarian = dataSource.getConnection();
                Statement statement = librarian.createStatement()) {
            librarian.setAutoCommit(false);
            statement.execute(
                    "UPDATE reader SET email = 'thuthu-sua@profile.test', status = 'LOCKED'"
                            + " WHERE id = "
                            + readerId);
            CompletableFuture<Integer> result =
                    CompletableFuture.supplyAsync(
                            () -> {
                                try {
                                    return update("{\"fullName\":\"Tên mới\"}")
                                            .andReturn()
                                            .getResponse()
                                            .getStatus();
                                } catch (Exception e) {
                                    throw new IllegalStateException(e);
                                }
                            });
            awaitBlockedQuery();
            librarian.commit();

            assertThat(result.get(10, TimeUnit.SECONDS)).isEqualTo(200);
        }
        assertThat(row(readerId))
                .startsWith("Tên mới|-|thuthu-sua@profile.test|STUDENT|2027-12-31|LOCKED");
    }

    private void awaitBlockedQuery() throws InterruptedException {
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
        while (jdbc.queryForObject(
                        "SELECT count(*) FROM pg_stat_activity WHERE wait_event_type = 'Lock'",
                        Integer.class)
                == 0) {
            assertThat(System.nanoTime()).as("Yêu cầu phải chờ khóa dòng").isLessThan(deadline);
            Thread.sleep(20);
        }
    }
}
