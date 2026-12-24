package vn.library.loan;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Locale;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

/** FR-25: thủ thư kiểm tra điều kiện mượn; FR-20: số đếm trên hồ sơ độc giả. */
class EligibilityApiTest extends LoanTestSupport {

    // FR-25: độc giả sạch được mượn, thủ thư thấy đúng người và mức tối đa của sinh viên.
    @Test
    void readerInGoodStandingIsEligible() throws Exception {
        long readerId = insertReader("an", null);

        check(cardNumberOf(readerId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reader.id").value(readerId))
                .andExpect(jsonPath("$.reader.fullName").value("Độc giả an"))
                .andExpect(jsonPath("$.reader.type").value("STUDENT"))
                .andExpect(jsonPath("$.reader.status").value("ACTIVE"))
                .andExpect(
                        jsonPath("$.reader.cardExpiryDate").value(today().plusYears(1).toString()))
                .andExpect(jsonPath("$.openLoanCount").value(0))
                .andExpect(jsonPath("$.maxBooks").value(5))
                .andExpect(jsonPath("$.unpaidFineCount").value(0))
                .andExpect(jsonPath("$.eligible").value(true))
                .andExpect(jsonPath("$.reasons").isEmpty());
    }

    // FR-25, FSD mục 5: phải nêu tất cả lý do một lần, đúng thứ tự và câu chữ của hợp đồng.
    @Test
    void everyReasonIsReported() throws Exception {
        long readerId = insertReader("binh", null);
        jdbc.update(
                "UPDATE reader SET status = 'LOCKED', card_expiry_date = ? WHERE id = ?",
                today().minusDays(1),
                readerId);
        long overdue = insertOpenLoanItem(readerId, "EL-1", today().minusDays(1));
        insertUnpaidFine(overdue, "LATE", 5000);
        for (int i = 2; i <= 5; i++) {
            insertOpenLoanItem(readerId, "EL-" + i, today().plusDays(1));
        }

        check(cardNumberOf(readerId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.eligible").value(false))
                .andExpect(jsonPath("$.openLoanCount").value(5))
                .andExpect(jsonPath("$.unpaidFineCount").value(1))
                .andExpect(
                        jsonPath(
                                "$.reasons[*].code",
                                Matchers.contains(
                                        "CARD_LOCKED",
                                        "CARD_EXPIRED",
                                        "UNPAID_FINE",
                                        "HAS_OVERDUE_LOAN",
                                        "MAX_BOOKS_REACHED")))
                .andExpect(jsonPath("$.reasons[0].message").value("Thẻ đã bị khóa"));
    }

    // FR-25: ngày cuối của thẻ và ngày đến hạn trả vẫn chưa phải là vi phạm; phạt đã đóng không
    // chặn; sách đã trả không tính là đang mượn.
    @Test
    void boundariesAndSettledHistoryDoNotBlock() throws Exception {
        long readerId = insertReader("chi", null);
        jdbc.update("UPDATE reader SET card_expiry_date = ? WHERE id = ?", today(), readerId);
        insertOpenLoanItem(readerId, "EL-10", today());
        long returned = insertOpenLoanItem(readerId, "EL-11", today().minusDays(9));
        jdbc.update(
                "UPDATE loan_item SET returned_at = now(), return_condition = 'GOOD',"
                        + " returned_by = 'thuthu01' WHERE id = ?",
                returned);
        long fineId = insertUnpaidFine(returned, "LATE", 5000);
        jdbc.update(
                "UPDATE fine SET status = 'PAID', paid_at = now(), paid_by = 'thuthu01'"
                        + " WHERE id = ?",
                fineId);

        check(cardNumberOf(readerId))
                .andExpect(jsonPath("$.openLoanCount").value(1))
                .andExpect(jsonPath("$.unpaidFineCount").value(0))
                .andExpect(jsonPath("$.eligible").value(true));
    }

    // FR-25: giảng viên được mượn nhiều hơn sinh viên, theo quy định đang áp dụng.
    @Test
    void lecturerHasOwnLimit() throws Exception {
        long readerId = insertReader("dung", null);
        jdbc.update("UPDATE reader SET type = 'LECTURER' WHERE id = ?", readerId);
        jdbc.update("UPDATE loan_rules SET max_books_lecturer = 1");
        insertOpenLoanItem(readerId, "EL-20", today());

        check(cardNumberOf(readerId))
                .andExpect(jsonPath("$.maxBooks").value(1))
                .andExpect(jsonPath("$.reasons[*].code", Matchers.contains("MAX_BOOKS_REACHED")));
    }

    // FR-25: mã thẻ quét hoặc gõ tay, chữ thường hay thừa khoảng trắng vẫn ra đúng thẻ.
    @Test
    void cardNumberIgnoresCaseAndSurroundingSpaces() throws Exception {
        String card = cardNumberOf(insertReader("em", null));

        check("  " + card.toLowerCase(Locale.ROOT) + " ")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reader.cardNumber").value(card));
    }

    // FR-25: thẻ không tồn tại là 404, không nhập mã thẻ là 400.
    @Test
    void unknownOrMissingCardNumberIsRejected() throws Exception {
        check("DG999999").andExpect(status().isNotFound());
        check(" ")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("cardNumber"));
        getJson("/api/loans/eligibility", librarian).andExpect(status().isBadRequest());
    }

    // FR-20: hồ sơ và danh sách độc giả đếm đúng sách đang mượn, phạt chưa đóng của từng người.
    @Test
    void readerScreensShowRealCounts() throws Exception {
        long borrower = insertReader("giang", null);
        insertReader("hai", null);
        long item = insertOpenLoanItem(borrower, "EL-30", today());
        insertOpenLoanItem(borrower, "EL-31", today());
        insertUnpaidFine(item, "DAMAGED", 25_000);

        getJson("/api/readers/" + borrower, librarian)
                .andExpect(jsonPath("$.openLoanCount").value(2))
                .andExpect(jsonPath("$.unpaidFineCount").value(1));
        getJson("/api/readers?q=@loans.test&sort=fullName,asc", librarian)
                .andExpect(jsonPath("$.items[0].openLoanCount").value(2))
                .andExpect(jsonPath("$.items[0].unpaidFineCount").value(1))
                .andExpect(jsonPath("$.items[1].openLoanCount").value(0))
                .andExpect(jsonPath("$.items[1].unpaidFineCount").value(0));
    }

    private ResultActions check(String cardNumber) throws Exception {
        return mockMvc.perform(
                withToken(
                        get("/api/loans/eligibility").param("cardNumber", cardNumber), librarian));
    }
}
