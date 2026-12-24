package vn.library.loan;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** FR-32: độc giả xem sách đang mượn, lịch sử và khoản phạt của mình. */
class MyLoanApiTest extends LoanTestSupport {

    private final UUID account = UUID.randomUUID();
    private final String reader = readerToken(account);

    // FR-32, FR-33: thấy hạn, số ngày còn lại và biết cuốn nào gia hạn được, vì sao không.
    @Test
    void openItemsShowRemainingDaysAndRenewability() throws Exception {
        long readerId = insertReader("an", account);
        long fine = insertOpenLoanItem(readerId, "MY-1", today().plusDays(5));
        long overdue = insertOpenLoanItem(readerId, "MY-2", today().minusDays(2));
        giveBack(insertOpenLoanItem(readerId, "MY-3", today()), 0);

        getJson("/api/me/loan-items?status=OPEN", reader)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalItems").value(2))
                .andExpect(jsonPath("$.items[0].id").value(overdue))
                .andExpect(jsonPath("$.items[0].daysRemaining").value(-2))
                .andExpect(jsonPath("$.items[0].overdueDays").value(2))
                .andExpect(jsonPath("$.items[0].renewable").value(false))
                .andExpect(
                        jsonPath(
                                "$.items[0].renewBlockReasons[*].code",
                                Matchers.contains("ITEM_OVERDUE")))
                .andExpect(jsonPath("$.items[1].id").value(fine))
                .andExpect(jsonPath("$.items[1].barcode").value("MY-1"))
                .andExpect(jsonPath("$.items[1].book.title").value("Sách MY-1"))
                .andExpect(jsonPath("$.items[1].dueDate").value(today().plusDays(5).toString()))
                .andExpect(jsonPath("$.items[1].daysRemaining").value(5))
                .andExpect(jsonPath("$.items[1].renewalCount").value(0))
                .andExpect(jsonPath("$.items[1].renewable").value(true))
                .andExpect(jsonPath("$.items[1].renewBlockReasons").isEmpty());
    }

    // FR-32, FR-33: điều danh sách nói phải đúng với kết quả khi bấm gia hạn.
    @Test
    void listedReasonsMatchWhatRenewAnswers() throws Exception {
        long readerId = insertReader("binh", account);
        long item = insertOpenLoanItem(readerId, "MY-10", today());
        insertUnpaidFine(item, "DAMAGED", 1000);
        jdbc.update("UPDATE loan_rules SET max_renewals = 0");

        getJson("/api/me/loan-items?status=OPEN", reader)
                .andExpect(
                        jsonPath(
                                "$.items[0].renewBlockReasons[*].code",
                                Matchers.contains("UNPAID_FINE", "MAX_RENEWALS_REACHED")));
        postJson("/api/me/loan-items/" + item + "/renew", reader, null)
                .andExpect(
                        jsonPath(
                                "$.errors[*].code",
                                Matchers.contains("UNPAID_FINE", "MAX_RENEWALS_REACHED")));
    }

    // FR-32: lịch sử chỉ gồm sách đã trả, mới trả đứng trước.
    @Test
    void historyListsReturnedItemsNewestFirst() throws Exception {
        long readerId = insertReader("chi", account);
        long earlier = insertOpenLoanItem(readerId, "MY-20", today().minusDays(3));
        long later = insertOpenLoanItem(readerId, "MY-21", today());
        insertOpenLoanItem(readerId, "MY-22", today());
        giveBack(earlier, 2);
        giveBack(later, 0);

        getJson("/api/me/loan-items?status=RETURNED", reader)
                .andExpect(jsonPath("$.totalItems").value(2))
                .andExpect(jsonPath("$.items[*].id", Matchers.contains((int) later, (int) earlier)))
                .andExpect(jsonPath("$.items[1].daysRemaining").value(-1))
                .andExpect(jsonPath("$.items[1].returnCondition").value("GOOD"))
                .andExpect(jsonPath("$.items[1].renewable").value(false));
    }

    // FR-32: tổng còn nợ tính trên mọi khoản chưa đóng, không theo trang hay bộ lọc đang xem.
    @Test
    void totalUnpaidIgnoresPageAndFilter() throws Exception {
        long readerId = insertReader("dung", account);
        long first = insertOpenLoanItem(readerId, "MY-30", today());
        long second = insertOpenLoanItem(readerId, "MY-31", today());
        insertUnpaidFine(first, "LATE", 5000);
        insertUnpaidFine(second, "LOST", 50_000);
        long paid = insertUnpaidFine(second, "LATE", 7000);
        jdbc.update(
                "UPDATE fine SET status = 'PAID', paid_at = now(), paid_by = 'thuthu01'"
                        + " WHERE id = ?",
                paid);

        getJson("/api/me/fines?size=1", reader)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.totalItems").value(3))
                .andExpect(jsonPath("$.totalPages").value(3))
                .andExpect(jsonPath("$.totalUnpaid").value(55_000));
        getJson("/api/me/fines?status=PAID", reader)
                .andExpect(jsonPath("$.totalItems").value(1))
                .andExpect(jsonPath("$.items[0].amount").value(7000))
                .andExpect(jsonPath("$.totalUnpaid").value(55_000));
    }

    // NFR-05: độc giả A không thấy lượt mượn hay khoản phạt của B, kể cả khi chèn tham số.
    @Test
    void otherReadersDataIsNeverShown() throws Exception {
        long other = insertReader("em", UUID.randomUUID());
        long item = insertOpenLoanItem(other, "MY-40", today());
        insertUnpaidFine(item, "LATE", 5000);
        insertReader("giang", account);

        assertEmpty("/api/me/loan-items");
        assertEmpty("/api/me/loan-items?readerId=" + other);
        assertEmpty("/api/me/fines");
        assertEmpty("/api/me/fines?readerId=" + other + "&readerQuery=em");
        getJson("/api/me/fines", reader).andExpect(jsonPath("$.totalUnpaid").value(0));
    }

    // NFR-05: tài khoản không có hồ sơ (ví dụ Admin) thấy rỗng, không phải dữ liệu của mọi người.
    @ParameterizedTest
    @ValueSource(strings = {"/api/me/loan-items", "/api/me/fines", "/api/me/fines?status=UNPAID"})
    void accountWithoutProfileSeesNothing(String url) throws Exception {
        long item = insertOpenLoanItem(insertReader("hai", null), "MY-50", today());
        insertUnpaidFine(item, "LATE", 5000);

        assertEmpty(url);
        getJson("/api/me/fines", reader).andExpect(jsonPath("$.totalUnpaid").value(0));
    }

    private void assertEmpty(String url) throws Exception {
        getJson(url, reader)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items").isEmpty())
                .andExpect(jsonPath("$.totalItems").value(0));
    }

    private void giveBack(long itemId, int daysAgo) {
        jdbc.update(
                "UPDATE loan_item SET returned_at = now() - make_interval(days => ?),"
                        + " return_condition = 'GOOD', returned_by = 'thuthu01' WHERE id = ?",
                daysAgo,
                itemId);
    }
}
