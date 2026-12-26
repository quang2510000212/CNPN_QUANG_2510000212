package vn.library.loan;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import java.time.Clock;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import vn.library.RealTokenTest;

/** Dữ liệu mượn, trả, phạt cho test. Dọn trước và sau mỗi test vì CSDL dùng chung. */
public abstract class LoanTestSupport extends RealTokenTest {

    protected static final long BOOK_PRICE = 50_000;
    private static final String TEST_DOMAIN = "@loans.test";

    @Autowired protected JdbcTemplate jdbc;
    @Autowired protected Clock clock;

    protected final String librarian =
            sign(claims("LIBRARIAN").claim("preferred_username", "thuthu01"));

    @BeforeEach
    @AfterEach
    void removeLoanData() {
        jdbc.update("DELETE FROM notification");
        jdbc.update("DELETE FROM reservation");
        jdbc.update("DELETE FROM fine");
        jdbc.update("DELETE FROM loan_item");
        jdbc.update("DELETE FROM loan");
        jdbc.update("DELETE FROM book_copy");
        jdbc.update("DELETE FROM book");
        jdbc.update("DELETE FROM category");
        jdbc.update("DELETE FROM author");
        jdbc.update("DELETE FROM publisher");
        jdbc.update("DELETE FROM reader WHERE email LIKE ?", "%" + TEST_DOMAIN);
        jdbc.update("DELETE FROM audit_log");
        jdbc.update(
                "UPDATE loan_rules SET loan_days = 14, max_books_student = 5,"
                        + " max_books_lecturer = 10, fine_per_day = 5000, damage_fine_rate = 0.5,"
                        + " lost_fine_rate = 1.0, hold_days = 3, max_renewals = 1");
    }

    protected LocalDate today() {
        return LocalDate.now(clock);
    }

    /** Sinh viên có thẻ còn hạn một năm, gắn với tài khoản {@code keycloakUserId}. */
    protected long insertReader(String localPart, UUID keycloakUserId) {
        return jdbc.queryForObject(
                "INSERT INTO reader (keycloak_user_id, card_number, full_name, email, type,"
                        + " card_expiry_date, status) VALUES (?, 'DG' ||"
                        + " lpad(nextval('reader_card_number_seq')::text, 6, '0'), ?, ?,"
                        + " 'STUDENT', ?, 'ACTIVE') RETURNING id",
                Long.class,
                keycloakUserId,
                "Độc giả " + localPart,
                localPart + TEST_DOMAIN,
                today().plusYears(1));
    }

    protected String cardNumberOf(long readerId) {
        return jdbc.queryForObject(
                "SELECT card_number FROM reader WHERE id = ?", String.class, readerId);
    }

    /** Token vai trò READER của đúng tài khoản gắn với hồ sơ. */
    protected static String readerToken(UUID keycloakUserId) {
        return sign(claims("READER").subject(keycloakUserId.toString()));
    }

    /** Đầu sách mới giá {@link #BOOK_PRICE} kèm một bản sao; trả mã bản sao. */
    protected long insertCopy(String barcode, String status) {
        long categoryId = insertNamed("category", barcode);
        long publisherId = insertNamed("publisher", barcode);
        long bookId =
                jdbc.queryForObject(
                        "INSERT INTO book (isbn, title, category_id, publisher_id, publish_year,"
                                + " price) VALUES (?, ?, ?, ?, 2020, ?) RETURNING id",
                        Long.class,
                        barcode,
                        "Sách " + barcode,
                        categoryId,
                        publisherId,
                        BOOK_PRICE);
        return jdbc.queryForObject(
                "INSERT INTO book_copy (book_id, barcode, status) VALUES (?, ?, ?) RETURNING id",
                Long.class,
                bookId,
                barcode,
                status);
    }

    /** Lượt mượn đang mở của một bản sao mới, hạn trả tùy chọn; trả mã lượt mượn. */
    protected long insertOpenLoanItem(long readerId, String barcode, LocalDate dueDate) {
        long copyId = insertCopy(barcode, "BORROWED");
        long loanId =
                jdbc.queryForObject(
                        "INSERT INTO loan (reader_id, borrowed_date, created_by)"
                                + " VALUES (?, ?, 'thuthu01') RETURNING id",
                        Long.class,
                        readerId,
                        dueDate.minusDays(14));
        return jdbc.queryForObject(
                "INSERT INTO loan_item (loan_id, copy_id, due_date) VALUES (?, ?, ?) RETURNING id",
                Long.class,
                loanId,
                copyId,
                dueDate);
    }

    protected long insertUnpaidFine(long loanItemId, String type, long amount) {
        return jdbc.queryForObject(
                "INSERT INTO fine (loan_item_id, type, amount) VALUES (?, ?, ?) RETURNING id",
                Long.class,
                loanItemId,
                type,
                amount);
    }

    protected ResultActions getJson(String url, String token) throws Exception {
        return mockMvc.perform(withToken(get(url), token));
    }

    protected ResultActions postJson(String url, String token, String body) throws Exception {
        return send(post(url), token, body);
    }

    protected ResultActions putJson(String url, String token, String body) throws Exception {
        return send(put(url), token, body);
    }

    private ResultActions send(MockHttpServletRequestBuilder request, String token, String body)
            throws Exception {
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        return mockMvc.perform(withToken(request, token));
    }

    /**
     * Chờ tới khi đủ số yêu cầu đang dừng ở khóa của CSDL, để test đồng thời chắc chắn chồng nhau.
     * Gọi trong giao dịch đang giữ khóa.
     */
    protected void awaitBlocked(int expected) {
        long deadline = System.nanoTime() + 20_000_000_000L;
        while (System.nanoTime() < deadline) {
            // Trong một giao dịch, pg_stat_activity giữ nguyên ảnh chụp đầu tiên nếu không xóa.
            jdbc.execute("SELECT pg_stat_clear_snapshot()");
            int blocked =
                    jdbc.queryForObject(
                            "SELECT count(*) FROM pg_stat_activity"
                                    + " WHERE datname = current_database()"
                                    + " AND wait_event_type = 'Lock'",
                            Integer.class);
            if (blocked >= expected) {
                return;
            }
            Thread.onSpinWait();
        }
        throw new AssertionError("Các yêu cầu không dừng ở khóa như mong đợi");
    }

    private long insertNamed(String table, String name) {
        return jdbc.queryForObject(
                "INSERT INTO " + table + " (name) VALUES (?) RETURNING id", Long.class, name);
    }
}
