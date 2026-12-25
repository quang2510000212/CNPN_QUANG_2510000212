package vn.library.report;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.library.loan.LoanTestSupport;

/** FR-37: số liệu Dashboard. */
class DashboardApiTest extends LoanTestSupport {

    // Test khác dùng chung CSDL có thể để lại độc giả; sách và lượt mượn đã được lớp cha dọn.
    @BeforeEach
    void removeAllReaders() {
        jdbc.update("DELETE FROM reader");
    }

    // Thư viện mới, chưa có dữ liệu: số 0 và mảng rỗng, không lỗi.
    @Test
    void emptyDatabaseGivesZeros() throws Exception {
        getJson("/api/dashboard/summary", librarian)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalBooks").value(0))
                .andExpect(jsonPath("$.totalCopies").value(0))
                .andExpect(jsonPath("$.borrowedCopies").value(0))
                .andExpect(jsonPath("$.overdueItems").value(0))
                .andExpect(jsonPath("$.activeReaders").value(0))
                .andExpect(jsonPath("$.unpaidFineAmount").value(0));
        getJson("/api/dashboard/loans-by-month", librarian)
                .andExpect(jsonPath("$.length()").value(12))
                .andExpect(jsonPath("$[11].month").value(YearMonth.from(today()).toString()))
                .andExpect(jsonPath("$[11].count").value(0));
        getJson("/api/dashboard/top-books", librarian).andExpect(jsonPath("$.length()").value(0));
        getJson("/api/dashboard/category-share", librarian)
                .andExpect(jsonPath("$.length()").value(0));
    }

    // Đến hạn hôm nay chưa phải quá hạn; thẻ khóa hoặc hết hạn không phải độc giả hoạt động;
    // tiền đã thu không còn là tiền chưa thu.
    @Test
    void summaryCountsOnlyWhatTheNamesSay() throws Exception {
        long active = insertReader("active", UUID.randomUUID());
        long locked = insertReader("locked", UUID.randomUUID());
        long expired = insertReader("expired", UUID.randomUUID());
        long lastDay = insertReader("lastday", UUID.randomUUID());
        jdbc.update("UPDATE reader SET status = 'LOCKED' WHERE id = ?", locked);
        jdbc.update(
                "UPDATE reader SET card_expiry_date = ? WHERE id = ?",
                today().minusDays(1),
                expired);
        jdbc.update("UPDATE reader SET card_expiry_date = ? WHERE id = ?", today(), lastDay);
        long overdue = insertOpenLoanItem(active, "B1", today().minusDays(1));
        insertOpenLoanItem(active, "B2", today());
        insertCopy("B3", "AVAILABLE");
        insertUnpaidFine(overdue, "LATE", 5_000);
        long paid = insertUnpaidFine(overdue, "DAMAGED", 25_000);
        jdbc.update(
                "UPDATE fine SET status = 'PAID', paid_at = now(), paid_by = 'thuthu01'"
                        + " WHERE id = ?",
                paid);

        getJson("/api/dashboard/summary", librarian)
                .andExpect(jsonPath("$.totalBooks").value(3))
                .andExpect(jsonPath("$.totalCopies").value(3))
                .andExpect(jsonPath("$.borrowedCopies").value(2))
                .andExpect(jsonPath("$.overdueItems").value(1))
                .andExpect(jsonPath("$.activeReaders").value(2))
                .andExpect(jsonPath("$.unpaidFineAmount").value(5_000));
    }

    // Đúng 12 tháng, tính theo ngày mượn: ngày đầu của tháng xa nhất được tính, trước đó thì không.
    @Test
    void loansByMonthCoversTheLastTwelveMonths() throws Exception {
        long reader = insertReader("an", UUID.randomUUID());
        LocalDate first = today().withDayOfMonth(1).minusMonths(11);
        borrowedOn(reader, "OLD", first.minusDays(1));
        borrowedOn(reader, "EDGE", first);
        borrowedOn(reader, "NOW1", today());
        borrowedOn(reader, "NOW2", today());

        getJson("/api/dashboard/loans-by-month", librarian)
                .andExpect(jsonPath("$.length()").value(12))
                .andExpect(jsonPath("$[0].month").value(YearMonth.from(first).toString()))
                .andExpect(jsonPath("$[0].count").value(1))
                .andExpect(jsonPath("$[1].count").value(0))
                .andExpect(jsonPath("$[11].count").value(2));
    }

    // Xếp theo lượt mượn (cả lượt đã trả), bằng nhau thì theo mã sách; chỉ lấy 10 sách có lượt
    // mượn.
    @Test
    void topBooksAndCategoryShareRankByLoanCount() throws Exception {
        long reader = insertReader("an", UUID.randomUUID());
        for (int i = 10; i < 21; i++) {
            borrowedOn(reader, "B" + i, today());
        }
        long popularCopy = insertCopy("POPULAR", "AVAILABLE");
        returnedLoan(reader, popularCopy);
        returnedLoan(reader, popularCopy);
        insertCopy("NEVER", "AVAILABLE");

        getJson("/api/dashboard/top-books", librarian)
                .andExpect(jsonPath("$.length()").value(10))
                .andExpect(jsonPath("$[0].title").value("Sách POPULAR"))
                .andExpect(jsonPath("$[0].loanCount").value(2))
                .andExpect(jsonPath("$[1].title").value("Sách B10"))
                .andExpect(jsonPath("$[9].title").value("Sách B18"));
        getJson("/api/dashboard/category-share", librarian)
                .andExpect(jsonPath("$.length()").value(12))
                .andExpect(jsonPath("$[0].name").value("POPULAR"))
                .andExpect(jsonPath("$[0].loanCount").value(2))
                .andExpect(jsonPath("$[1].loanCount").value(1));
    }

    private void borrowedOn(long readerId, String barcode, LocalDate borrowedDate) {
        insertOpenLoanItem(readerId, barcode, borrowedDate.plusDays(14));
    }

    private void returnedLoan(long readerId, long copyId) {
        long loanId =
                jdbc.queryForObject(
                        "INSERT INTO loan (reader_id, borrowed_date, created_by)"
                                + " VALUES (?, ?, 'thuthu01') RETURNING id",
                        Long.class,
                        readerId,
                        today());
        jdbc.update(
                "INSERT INTO loan_item (loan_id, copy_id, due_date, returned_at,"
                        + " return_condition, returned_by)"
                        + " VALUES (?, ?, ?, now(), 'GOOD', 'thuthu01')",
                loanId,
                copyId,
                today().plusDays(14));
    }
}
