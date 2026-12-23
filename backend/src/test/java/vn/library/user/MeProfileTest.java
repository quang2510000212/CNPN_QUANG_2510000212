package vn.library.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.nimbusds.jwt.JWTClaimsSet;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import javax.sql.DataSource;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.ResultActions;
import vn.library.RealTokenTest;
import vn.library.common.TimeConfig;

// FR-03, CH-07: hồ sơ độc giả được cấp khi đăng nhập lần đầu.
class MeProfileTest extends RealTokenTest {

    @MockitoBean private Clock clock;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private DataSource dataSource;

    private final String email = "docgia-" + UUID.randomUUID() + "@example.com";

    // 23:30 UTC ngày 22 đã là ngày 23 ở Việt Nam: hạn thẻ phải tính theo giờ Việt Nam.
    @BeforeEach
    void fixToday() {
        when(clock.getZone()).thenReturn(TimeConfig.VIETNAM_ZONE);
        when(clock.instant()).thenReturn(Instant.parse("2026-12-22T23:30:00Z"));
    }

    // TC-03-02: độc giả mới được cấp đúng một thẻ sinh viên hạn 1 năm.
    @Test
    void firstLoginOfReaderCreatesOneStudentCard() throws Exception {
        String token = sign(reader(email));

        String first =
                me(token)
                        .andExpect(status().isOk())
                        .andExpect(jsonPath("$.username").value("docgia01"))
                        .andExpect(jsonPath("$.fullName").value("Nguyễn An"))
                        .andExpect(jsonPath("$.reader.email").value(email))
                        .andExpect(jsonPath("$.reader.fullName").value("Nguyễn An"))
                        .andExpect(jsonPath("$.reader.phone").value((Object) null))
                        .andExpect(jsonPath("$.reader.type").value("STUDENT"))
                        .andExpect(jsonPath("$.reader.status").value("ACTIVE"))
                        .andExpect(jsonPath("$.reader.cardExpiryDate").value("2027-12-23"))
                        .andExpect(jsonPath("$.readerIssue").doesNotExist())
                        .andReturn()
                        .getResponse()
                        .getContentAsString();
        String cardNumber = JsonPath.read(first, "$.reader.cardNumber");

        assertThat(cardNumber).matches("DG\\d{6}");
        me(token).andExpect(jsonPath("$.reader.cardNumber").value(cardNumber));
        assertThat(cardsFor(email)).isEqualTo(1);
    }

    @Test
    void accountWithoutReaderRoleGetsNoCard() throws Exception {
        me(sign(account(email, "LIBRARIAN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reader").value((Object) null))
                .andExpect(jsonPath("$.readerIssue").doesNotExist());

        assertThat(cardsFor(email)).isZero();
    }

    // Người đã có thẻ vẫn xem được thẻ của mình dù vai trò READER bị thu hồi.
    @Test
    void linkedCardIsReturnedWithoutReaderRole() throws Exception {
        JWTClaimsSet.Builder claims = reader(email);
        me(sign(claims));

        me(sign(claims.claim("realm_access", null)))
                .andExpect(jsonPath("$.reader.email").value(email));
    }

    // TC-03-01, FR-03: khách không xem được tài khoản; mỗi vai trò nhận đúng tập quyền của mình.
    @Test
    void guestCannotReadTheAccount() throws Exception {
        mockMvc.perform(get("/api/me")).andExpect(status().isUnauthorized());
    }

    @ParameterizedTest
    @CsvSource({
        "ADMIN, AUDIT_VIEW BOOK_IMPORT BOOK_MANAGE BOOK_VIEW FINE_MANAGE LOAN_CREATE"
                + " LOAN_RENEW_OWN LOAN_RETURN LOAN_VIEW_OWN READER_MANAGE READER_VIEW"
                + " REPORT_VIEW RESERVATION_OWN ROLE_MANAGE USER_MANAGE",
        "LIBRARIAN, BOOK_IMPORT BOOK_MANAGE BOOK_VIEW FINE_MANAGE LOAN_CREATE LOAN_RETURN"
                + " READER_MANAGE READER_VIEW REPORT_VIEW",
        "READER, LOAN_RENEW_OWN LOAN_VIEW_OWN RESERVATION_OWN"
    })
    void eachRoleGetsExactlyItsPermissions(String role, String expected) throws Exception {
        me(sign(account(email, role)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.permissions").value(contains(expected.split(" "))));
    }

    // FR-05: giao diện ẩn hiện menu theo mã quyền, nên phải đúng ma trận, sắp xếp, không trùng.
    // FR-06: vai trò Keycloak tự thêm không phải vai trò của thư viện.
    @Test
    void reportsApplicationRolesAndTheUnionOfPermissions() throws Exception {
        me(sign(
                        claims(
                                "READER",
                                "offline_access",
                                "uma_authorization",
                                "default-roles-library",
                                "LIBRARIAN")))
                .andExpect(jsonPath("$.roles").value(contains("LIBRARIAN", "READER")))
                .andExpect(
                        jsonPath("$.permissions")
                                .value(
                                        contains(
                                                "BOOK_IMPORT",
                                                "BOOK_MANAGE",
                                                "BOOK_VIEW",
                                                "FINE_MANAGE",
                                                "LOAN_CREATE",
                                                "LOAN_RENEW_OWN",
                                                "LOAN_RETURN",
                                                "LOAN_VIEW_OWN",
                                                "READER_MANAGE",
                                                "READER_VIEW",
                                                "REPORT_VIEW",
                                                "RESERVATION_OWN")));
    }

    // TC-03-03: thủ thư lập thẻ trước, người dùng đã xác minh email thì nhận đúng thẻ đó.
    @Test
    void verifiedEmailClaimsTheExistingCardIgnoringCase() throws Exception {
        insertCard("DG900001", email.toUpperCase(), null);

        me(sign(reader(email))).andExpect(jsonPath("$.reader.cardNumber").value("DG900001"));

        assertThat(cardsFor(email)).isEqualTo(1);
    }

    // TC-03-04: chưa xác minh email mà nhận thẻ là chiếm được hồ sơ của người khác.
    @Test
    void unverifiedEmailNeitherClaimsNorCreates() throws Exception {
        insertCard("DG900002", email, null);

        me(sign(reader(email).claim("email_verified", false)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reader").value((Object) null))
                .andExpect(jsonPath("$.readerIssue").value("EMAIL_IN_USE"));

        assertThat(cardsFor(email)).isEqualTo(1);
        assertThat(ownerOf("DG900002")).isNull();
    }

    // Xác minh email chỉ bắt buộc khi gắn hồ sơ có sẵn, không phải khi tạo mới.
    @Test
    void unverifiedEmailWithoutExistingCardStillGetsOne() throws Exception {
        me(sign(reader(email).claim("email_verified", false)))
                .andExpect(jsonPath("$.reader.email").value(email));
    }

    // TC-03-05: email đã thuộc tài khoản khác thì không tạo, không chuyển chủ thẻ.
    @Test
    void emailOfAnotherAccountIsReported() throws Exception {
        UUID owner = UUID.randomUUID();
        insertCard("DG900003", email, owner);

        me(sign(reader(email.toUpperCase())))
                .andExpect(jsonPath("$.reader").value((Object) null))
                .andExpect(jsonPath("$.readerIssue").value("EMAIL_IN_USE"));

        assertThat(cardsFor(email)).isEqualTo(1);
        assertThat(ownerOf("DG900003")).isEqualTo(owner);
    }

    @Test
    void tokenWithoutEmailOrNameStillWorks() throws Exception {
        me(sign(claims("READER").claim("preferred_username", "khongten")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("khongten"))
                .andExpect(jsonPath("$.email").value((Object) null))
                .andExpect(jsonPath("$.reader").value((Object) null));
    }

    // FR-03: người tự đăng ký nhập họ tên quá dài vẫn phải vào được ứng dụng.
    @Test
    void overlongNameIsCutInTheCard() throws Exception {
        me(sign(
                        reader(email)
                                .claim("family_name", "B".repeat(200))
                                .claim("given_name", "A".repeat(200))))
                .andExpect(status().isOk())
                .andExpect(
                        jsonPath("$.reader.fullName")
                                .value("B".repeat(200) + " " + "A".repeat(54)));
    }

    // CH-07: CSDL không được giữ hai hồ sơ chỉ khác hoa thường của email.
    @Test
    void databaseRejectsEmailDifferingOnlyInCase() {
        insertCard("DG900004", email, null);

        org.assertj.core.api.Assertions.assertThatThrownBy(
                        () -> insertCard("DG900005", email.toUpperCase(), null))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    // TC-03-02: hai yêu cầu đồng thời chỉ tạo một hồ sơ.
    @Test
    void concurrentFirstLoginsCreateOneCard() throws Exception {
        String token = sign(reader(email));

        List<String> bodies = callTwiceWhileWritesAreBlocked(token);

        assertThat(cardsFor(email)).isEqualTo(1);
        assertThat(cardNumberIn(bodies.get(0))).isEqualTo(cardNumberIn(bodies.get(1)));
    }

    @Test
    void concurrentLoginsClaimTheExistingCardOnce() throws Exception {
        insertCard("DG900006", email, null);

        List<String> bodies = callTwiceWhileWritesAreBlocked(sign(reader(email)));

        assertThat(bodies).allSatisfy(body -> assertThat(cardNumberIn(body)).isEqualTo("DG900006"));
    }

    /**
     * Khóa bảng cho đọc nhưng chặn ghi: cả hai yêu cầu đều thấy "chưa có hồ sơ" rồi cùng chờ ở lệnh
     * ghi, nên tranh chấp chắc chắn xảy ra chứ không nhờ may rủi.
     */
    private List<String> callTwiceWhileWritesAreBlocked(String token) throws Exception {
        ExecutorService threads = Executors.newFixedThreadPool(2);
        try (Connection lock = dataSource.getConnection();
                Statement statement = lock.createStatement()) {
            lock.setAutoCommit(false);
            statement.execute("LOCK TABLE reader IN EXCLUSIVE MODE");
            List<CompletableFuture<String>> calls =
                    List.of(
                            CompletableFuture.supplyAsync(() -> body(token), threads),
                            CompletableFuture.supplyAsync(() -> body(token), threads));
            awaitBlockedWriters(2);
            lock.commit();
            return List.of(
                    calls.get(0).get(10, TimeUnit.SECONDS), calls.get(1).get(10, TimeUnit.SECONDS));
        } finally {
            threads.shutdownNow();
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

    private String body(String token) {
        try {
            return me(token)
                    .andExpect(status().isOk())
                    .andReturn()
                    .getResponse()
                    .getContentAsString();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private static String cardNumberIn(String body) {
        return JsonPath.read(body, "$.reader.cardNumber");
    }

    private ResultActions me(String token) throws Exception {
        return mockMvc.perform(withToken(get("/api/me"), token));
    }

    private static JWTClaimsSet.Builder reader(String email) {
        return account(email, "READER");
    }

    private static JWTClaimsSet.Builder account(String email, String role) {
        return claims(role)
                .claim("preferred_username", "docgia01")
                .claim("name", "An Nguyễn")
                .claim("given_name", "An")
                .claim("family_name", "Nguyễn")
                .claim("email", email)
                .claim("email_verified", true);
    }

    private void insertCard(String cardNumber, String cardEmail, UUID owner) {
        jdbc.update(
                "INSERT INTO reader (keycloak_user_id, card_number, full_name, email, type,"
                        + " card_expiry_date, status)"
                        + " VALUES (?, ?, 'Lê Bình', ?, 'LECTURER', DATE '2030-01-01', 'ACTIVE')",
                owner,
                cardNumber,
                cardEmail);
    }

    private int cardsFor(String cardEmail) {
        return jdbc.queryForObject(
                "SELECT count(*) FROM reader WHERE lower(email) = lower(?)", int.class, cardEmail);
    }

    private UUID ownerOf(String cardNumber) {
        return jdbc.queryForObject(
                "SELECT keycloak_user_id FROM reader WHERE card_number = ?",
                UUID.class,
                cardNumber);
    }
}
