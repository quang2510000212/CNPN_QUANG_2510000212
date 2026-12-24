package vn.library.loan;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

/** FR-28: thủ thư tra lượt mượn đang mở theo mã vạch trước khi nhận trả. */
class OpenLoanItemTest extends LoanTestSupport {

    private ResultActions lookUp(String barcode) throws Exception {
        return getJson("/api/loan-items/open?barcode=" + barcode, librarian);
    }

    // FR-28, FR-29: phạt dự kiến = số ngày trễ × finePerDay, để thủ thư báo trước cho độc giả.
    @Test
    void showsReaderAndEstimatedLateFeeOfAnOverdueBook() throws Exception {
        long readerId = insertReader("qua-han", UUID.randomUUID());
        long itemId = insertOpenLoanItem(readerId, "BC-TRE", today().minusDays(3));

        lookUp("BC-TRE")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.item.id").value(itemId))
                .andExpect(jsonPath("$.item.barcode").value("BC-TRE"))
                .andExpect(jsonPath("$.item.book.title").value("Sách BC-TRE"))
                .andExpect(jsonPath("$.item.returnedAt").isEmpty())
                .andExpect(jsonPath("$.loanId").isNumber())
                .andExpect(jsonPath("$.reader.id").value(readerId))
                .andExpect(jsonPath("$.reader.cardNumber").value(cardNumberOf(readerId)))
                .andExpect(jsonPath("$.reader.fullName").value("Độc giả qua-han"))
                .andExpect(jsonPath("$.overdueDays").value(3))
                .andExpect(jsonPath("$.estimatedLateFee").value(15_000));
    }

    // FR-29: trả đúng ngày hạn chưa phải là trễ.
    @Test
    void chargesNothingOnTheDueDate() throws Exception {
        insertOpenLoanItem(insertReader("dung-han", UUID.randomUUID()), "BC-HAN", today());

        lookUp("BC-HAN")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.overdueDays").value(0))
                .andExpect(jsonPath("$.estimatedLateFee").value(0));
    }

    // FR-29: phạt tính theo quy định tại lúc trả, không theo lúc mượn.
    @Test
    void estimatesWithTheCurrentFinePerDay() throws Exception {
        insertOpenLoanItem(
                insertReader("doi-muc", UUID.randomUUID()), "BC-MUC", today().minusDays(2));
        jdbc.update("UPDATE loan_rules SET fine_per_day = 7000");

        lookUp("BC-MUC").andExpect(jsonPath("$.estimatedLateFee").value(14_000));
    }

    // Máy quét hay thêm khoảng trắng ở hai đầu mã vạch.
    @Test
    void ignoresSurroundingSpacesInTheBarcode() throws Exception {
        insertOpenLoanItem(insertReader("quet", UUID.randomUUID()), "BC-QUET", today());

        lookUp(" BC-QUET ").andExpect(status().isOk());
    }

    // FR-28: không có lượt mượn mở (đã trả, chưa từng mượn, mã lạ) thì 404.
    @Test
    void answersNotFoundWithoutAnOpenLoan() throws Exception {
        long itemId =
                insertOpenLoanItem(insertReader("da-tra", UUID.randomUUID()), "BC-TRA", today());
        jdbc.update(
                "UPDATE loan_item SET returned_at = now(), return_condition = 'GOOD',"
                        + " returned_by = 'thuthu01' WHERE id = ?",
                itemId);
        insertCopy("BC-KHO", "AVAILABLE");

        for (String barcode : new String[] {"BC-TRA", "BC-KHO", "KHONG-CO"}) {
            lookUp(barcode)
                    .andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.code").value("NOT_FOUND"));
        }
    }

    @Test
    void rejectsAMissingOrBlankBarcode() throws Exception {
        for (String url : new String[] {"/api/loan-items/open", "/api/loan-items/open?barcode= "}) {
            getJson(url, librarian)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                    .andExpect(jsonPath("$.errors[0].field").value("barcode"));
        }
    }
}
