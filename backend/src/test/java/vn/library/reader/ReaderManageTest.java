package vn.library.reader;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import javax.sql.DataSource;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.ResultActions;
import vn.library.common.TimeConfig;
import vn.library.security.PermissionService;

// FR-21: thủ thư lập, sửa, gia hạn, khóa thẻ độc giả.
class ReaderManageTest extends ReaderApiTestSupport {

    // 23:30 UTC ngày 22 đã là ngày 23 ở Việt Nam: mọi ngày phải tính theo giờ Việt Nam.
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 23);

    @MockitoBean private Clock clock;
    @Autowired private DataSource dataSource;
    @Autowired private PermissionService permissionCache;

    @BeforeEach
    void fixToday() {
        when(clock.getZone()).thenReturn(TimeConfig.VIETNAM_ZONE);
        when(clock.instant()).thenReturn(Instant.parse("2026-12-22T23:30:00Z"));
    }

    // TC-21-01: thẻ mới có mã tự sinh, đang hoạt động, chưa gắn tài khoản; ghi nhật ký người lập.
    @Test
    void creatingACardGeneratesTheNumberAndLogsTheLibrarian() throws Exception {
        String body =
                create(
                                librarian,
                                "Phạm Dũng",
                                "dung.pham",
                                "0912345678",
                                "LECTURER",
                                TODAY.plusYears(2))
                        .andExpect(status().isCreated())
                        .andExpect(jsonPath("$.fullName").value("Phạm Dũng"))
                        .andExpect(jsonPath("$.email").value("dung.pham" + TEST_DOMAIN))
                        .andExpect(jsonPath("$.phone").value("0912345678"))
                        .andExpect(jsonPath("$.type").value("LECTURER"))
                        .andExpect(jsonPath("$.status").value("ACTIVE"))
                        .andExpect(jsonPath("$.cardExpiryDate").value("2028-12-23"))
                        .andExpect(jsonPath("$.openLoanCount").value(0))
                        .andReturn()
                        .getResponse()
                        .getContentAsString();
        String card = JsonPath.read(body, "$.cardNumber");

        assertThat(card).matches("DG\\d{6}");
        assertThat(
                        jdbc.queryForObject(
                                "SELECT keycloak_user_id FROM reader WHERE card_number = ?",
                                UUID.class,
                                card))
                .isNull();
        assertThat(
                        jdbc.queryForList(
                                "SELECT username, action, entity_type, entity_id FROM audit_log"))
                .singleElement()
                .satisfies(
                        entry ->
                                assertThat(entry)
                                        .containsEntry("username", "thuthu01")
                                        .containsEntry("action", "CREATE")
                                        .containsEntry("entity_type", "READER")
                                        .containsEntry("entity_id", card));
    }

    // FR-21: mã thẻ cấp tay và mã cấp khi độc giả tự đăng nhập chung một dãy, không trùng nhau.
    @Test
    void cardNumbersShareTheSequenceWithSelfRegistration() throws Exception {
        long first = cardSequenceOf(createCard("dung1"));

        String selfToken =
                sign(
                        claims("READER")
                                .claim("preferred_username", "tuphucvu")
                                .claim("email", "tu" + UUID.randomUUID() + TEST_DOMAIN)
                                .claim("email_verified", true));
        String selfCard =
                JsonPath.read(
                        mockMvc.perform(withToken(get("/api/me"), selfToken))
                                .andReturn()
                                .getResponse()
                                .getContentAsString(),
                        "$.reader.cardNumber");
        long last = cardSequenceOf(createCard("dung2"));

        assertThat(cardSequenceOf(selfCard)).isEqualTo(first + 1);
        assertThat(last).isEqualTo(first + 2);
    }

    // FR-21: email trùng (không phân biệt hoa thường) không được lập thẻ thứ hai.
    @Test
    void duplicateEmailIsRejectedIgnoringCase() throws Exception {
        createCard("trung");

        create(librarian, "Người Khác", "TRUNG", null, "STUDENT", TODAY.plusYears(1))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONFLICT"))
                .andExpect(jsonPath("$.errors[0].field").value("email"))
                .andExpect(jsonPath("$.errors[0].message").value("Email đã được sử dụng"));
    }

    // FR-21: hai thủ thư cùng lập thẻ cho một email thì chỉ một thẻ được tạo, người kia nhận 409.
    @Test
    void concurrentCreationsWithTheSameEmailMakeOneCard() throws Exception {
        List<Integer> statuses = callTwiceWhileWritesAreBlocked();

        assertThat(statuses).containsExactlyInAnyOrder(201, 409);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM reader WHERE email = ?",
                                Integer.class,
                                "dua" + TEST_DOMAIN))
                .isEqualTo(1);
    }

    // FR-21: giá trị dài hơn cột là lỗi dữ liệu (400), không phải lỗi hệ thống.
    @Test
    void valuesLongerThanTheColumnsAreRejected() throws Exception {
        create(librarian, "A".repeat(256), "dai1", null, "STUDENT", TODAY)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("fullName"));
        create(librarian, "Hợp lệ", "dai2", "1".repeat(21), "STUDENT", TODAY)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("phone"));
        create(librarian, "Hợp lệ", "e".repeat(250), null, "STUDENT", TODAY)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("email"));
    }

    // FR-21: hạn thẻ khi tạo không ở quá khứ; đúng hôm nay (giờ Việt Nam) vẫn được.
    @Test
    void expiryDateMayBeTodayButNotThePast() throws Exception {
        create(librarian, "Hôm Nay", "homnay", null, "STUDENT", TODAY.minusDays(1))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("cardExpiryDate"));
        create(librarian, "Hôm Nay", "homnay", null, "STUDENT", TODAY)
                .andExpect(status().isCreated());
    }

    @Test
    void missingFieldsAndUnknownTypeAreRejected() throws Exception {
        send(post("/api/readers"), librarian, "{}").andExpect(status().isBadRequest());
        send(
                        post("/api/readers"),
                        librarian,
                        "{\"fullName\":\"A\",\"email\":\"a@readers.test\",\"type\":\"ALIEN\","
                                + "\"cardExpiryDate\":\"2030-01-01\"}")
                .andExpect(status().isBadRequest());
        send(
                        post("/api/readers"),
                        librarian,
                        "{\"fullName\":\"A\",\"email\":\"khong-phai-email\",\"type\":\"STUDENT\","
                                + "\"cardExpiryDate\":\"2030-01-01\"}")
                .andExpect(status().isBadRequest());
    }

    // NFR-04: quyền theo mã quyền, không theo tên vai trò; chỉ được xem thì không được lập thẻ.
    @Test
    void viewPermissionAloneCannotManageCards() throws Exception {
        jdbc.update("INSERT INTO role_permission VALUES ('TMP_VIEWER', 'READER_VIEW')");
        permissionCache.evictAfterCommit();
        try {
            KEYCLOAK.add("TMP_VIEWER", null);
            String viewer = sign(claims("TMP_VIEWER"));

            getReaders(viewer, "").andExpect(status().isOk());
            create(viewer, "Không Được", "khongduoc", null, "STUDENT", TODAY)
                    .andExpect(status().isForbidden());
        } finally {
            jdbc.update("DELETE FROM role_permission WHERE role_name = 'TMP_VIEWER'");
            permissionCache.evictAfterCommit();
        }
    }

    // TC-21-02: sửa thông tin giữ nguyên hạn thẻ và trạng thái; email đổi sang email người khác là
    // 409.
    @Test
    void editingKeepsTheExpiryAndRejectsAnotherReadersEmail() throws Exception {
        long id = idOf(createCard("sua1"));
        createCard("sua2");

        send(
                        put("/api/readers/{id}", id),
                        librarian,
                        "{\"fullName\":\"Tên Mới\",\"email\":\"SUA1"
                                + TEST_DOMAIN
                                + "\",\"phone\":null,\"type\":\"LECTURER\","
                                + "\"cardExpiryDate\":\"2099-01-01\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("Tên Mới"))
                .andExpect(jsonPath("$.type").value("LECTURER"))
                .andExpect(jsonPath("$.phone").value((Object) null))
                .andExpect(jsonPath("$.cardExpiryDate").value(TODAY.plusYears(1).toString()));

        edit(id, "Tên Mới", "sua2" + TEST_DOMAIN.toUpperCase())
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errors[0].field").value("email"));
        edit(999999999L, "Không Có", "khongco" + TEST_DOMAIN).andExpect(status().isNotFound());
        assertThat(jdbc.queryForList("SELECT action FROM audit_log WHERE action = 'UPDATE'"))
                .hasSize(1);
    }

    // TC-21-03: còn hạn thì cộng từ hạn cũ.
    @Test
    void extendingAValidCardAddsMonthsToTheOldExpiry() throws Exception {
        long id = insertReader("Còn Hạn", "conhan", "STUDENT", "ACTIVE", TODAY.plusDays(10));

        extend(id, 6)
                .andExpect(status().isOk())
                .andExpect(
                        jsonPath("$.cardExpiryDate")
                                .value(TODAY.plusDays(10).plusMonths(6).toString()));
    }

    // TC-21-03: thẻ đã hết hạn thì tính từ hôm nay, nếu không độc giả được gia hạn mà vẫn hết hạn.
    @Test
    void extendingAnExpiredCardCountsFromToday() throws Exception {
        long id = insertReader("Hết Hạn", "hethan", "STUDENT", "ACTIVE", TODAY.minusYears(1));

        extend(id, 12)
                .andExpect(jsonPath("$.cardExpiryDate").value(TODAY.plusMonths(12).toString()));
    }

    // Thẻ hết hạn đúng hôm qua đã hết hạn; hết hạn đúng hôm nay thì còn dùng hết hôm nay.
    @Test
    void cardExpiringTodayIsStillValid() throws Exception {
        long id = insertReader("Hôm Nay", "hethomnay", "STUDENT", "ACTIVE", TODAY);

        extend(id, 1).andExpect(jsonPath("$.cardExpiryDate").value(TODAY.plusMonths(1).toString()));
    }

    // TC-21-03: số tháng từ 1 đến 48.
    @Test
    void monthsOutsideOneToFortyEightAreRejected() throws Exception {
        long id = idOf(createCard("thang"));

        extend(id, 0).andExpect(status().isBadRequest());
        extend(id, 49).andExpect(status().isBadRequest());
        send(post("/api/readers/{id}/extend-card", id), librarian, "{}")
                .andExpect(status().isBadRequest());
        extend(id, 48).andExpect(status().isOk());
        extend(999999999L, 1).andExpect(status().isNotFound());
    }

    // TC-21-03: hai lần gia hạn cùng lúc phải cộng dồn, không mất lần nào.
    @Test
    void concurrentExtensionsAreBothApplied() throws Exception {
        long id = insertReader("Đồng Thời", "dongthoi", "STUDENT", "ACTIVE", TODAY.plusDays(5));
        ExecutorService threads = Executors.newFixedThreadPool(2);
        try (Connection lock = dataSource.getConnection();
                Statement statement = lock.createStatement()) {
            lock.setAutoCommit(false);
            statement.execute("SELECT 1 FROM reader WHERE id = " + id + " FOR UPDATE");
            List<CompletableFuture<Void>> calls =
                    List.of(
                            CompletableFuture.runAsync(() -> extendQuietly(id), threads),
                            CompletableFuture.runAsync(() -> extendQuietly(id), threads));
            awaitBlockedWriters(2);
            lock.commit();
            for (CompletableFuture<Void> call : calls) {
                call.get(10, TimeUnit.SECONDS);
            }
        } finally {
            threads.shutdownNow();
        }

        assertThat(
                        jdbc.queryForObject(
                                "SELECT card_expiry_date FROM reader WHERE id = ?",
                                LocalDate.class,
                                id))
                .isEqualTo(TODAY.plusDays(5).plusMonths(2));
    }

    // TC-21-04: khóa rồi mở khóa thẻ; thao tác lặp lại không sinh nhật ký thừa.
    @Test
    void lockingAndUnlockingTheCard() throws Exception {
        long id = idOf(createCard("khoa"));
        jdbc.update("DELETE FROM audit_log");

        setStatus(id, "LOCKED")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("LOCKED"));
        setStatus(id, "LOCKED").andExpect(jsonPath("$.status").value("LOCKED"));
        mockMvc.perform(withToken(get("/api/readers/{id}", id), librarian))
                .andExpect(jsonPath("$.status").value("LOCKED"));
        setStatus(id, "ACTIVE").andExpect(jsonPath("$.status").value("ACTIVE"));

        assertThat(jdbc.queryForList("SELECT detail FROM audit_log ORDER BY id", String.class))
                .containsExactly("Khóa thẻ", "Mở khóa thẻ");
    }

    @Test
    void invalidOrMissingStatusIsRejected() throws Exception {
        long id = idOf(createCard("trangthai"));

        setStatus(id, "BANNED").andExpect(status().isBadRequest());
        send(put("/api/readers/{id}/status", id), librarian, "{}")
                .andExpect(status().isBadRequest());
        setStatus(999999999L, "LOCKED").andExpect(status().isNotFound());
    }

    private String createCard(String localPart) throws Exception {
        return JsonPath.read(
                create(
                                librarian,
                                "Thẻ " + localPart,
                                localPart,
                                null,
                                "STUDENT",
                                TODAY.plusYears(1))
                        .andExpect(status().isCreated())
                        .andReturn()
                        .getResponse()
                        .getContentAsString(),
                "$.cardNumber");
    }

    private long idOf(String cardNumber) {
        return jdbc.queryForObject(
                "SELECT id FROM reader WHERE card_number = ?", Long.class, cardNumber);
    }

    private static long cardSequenceOf(String cardNumber) {
        return Long.parseLong(cardNumber.substring(2));
    }

    private ResultActions create(
            String token,
            String fullName,
            String localPart,
            String phone,
            String type,
            LocalDate expiry)
            throws Exception {
        return send(
                post("/api/readers"),
                token,
                "{\"fullName\":\"%s\",\"email\":\"%s\",\"phone\":%s,\"type\":\"%s\",\"cardExpiryDate\":\"%s\"}"
                        .formatted(
                                fullName,
                                localPart + TEST_DOMAIN,
                                phone == null ? "null" : "\"" + phone + "\"",
                                type,
                                expiry));
    }

    private ResultActions edit(long id, String fullName, String email) throws Exception {
        return send(
                put("/api/readers/{id}", id),
                librarian,
                "{\"fullName\":\"%s\",\"email\":\"%s\",\"phone\":null,\"type\":\"STUDENT\"}"
                        .formatted(fullName, email));
    }

    private ResultActions extend(long id, int months) throws Exception {
        return send(
                post("/api/readers/{id}/extend-card", id),
                librarian,
                "{\"months\":" + months + "}");
    }

    private void extendQuietly(long id) {
        try {
            extend(id, 1).andExpect(status().isOk());
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private ResultActions setStatus(long id, String value) throws Exception {
        return send(
                put("/api/readers/{id}/status", id), librarian, "{\"status\":\"" + value + "\"}");
    }

    /**
     * Khóa bảng cho đọc nhưng chặn ghi: cả hai yêu cầu cùng qua bước kiểm email rồi chờ ở lệnh ghi.
     */
    private List<Integer> callTwiceWhileWritesAreBlocked() throws Exception {
        ExecutorService threads = Executors.newFixedThreadPool(2);
        try (Connection lock = dataSource.getConnection();
                Statement statement = lock.createStatement()) {
            lock.setAutoCommit(false);
            statement.execute("LOCK TABLE reader IN EXCLUSIVE MODE");
            List<CompletableFuture<Integer>> calls =
                    List.of(
                            CompletableFuture.supplyAsync(this::createDua, threads),
                            CompletableFuture.supplyAsync(this::createDua, threads));
            awaitBlockedWriters(2);
            lock.commit();
            return List.of(
                    calls.get(0).get(10, TimeUnit.SECONDS), calls.get(1).get(10, TimeUnit.SECONDS));
        } finally {
            threads.shutdownNow();
        }
    }

    private int createDua() {
        try {
            return create(librarian, "Đứa Trẻ", "dua", null, "STUDENT", TODAY.plusYears(1))
                    .andReturn()
                    .getResponse()
                    .getStatus();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private void awaitBlockedWriters(int expected) throws InterruptedException, SQLException {
        Instant deadline = Instant.now().plusSeconds(10);
        while (jdbc.queryForObject("SELECT count(*) FROM pg_locks WHERE NOT granted", int.class)
                < expected) {
            assertThat(Instant.now()).isBefore(deadline);
            Thread.sleep(20);
        }
    }
}
