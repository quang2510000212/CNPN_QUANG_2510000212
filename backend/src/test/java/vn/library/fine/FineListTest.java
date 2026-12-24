package vn.library.fine;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.test.web.servlet.ResultActions;
import vn.library.loan.LoanTestSupport;

/** FR-34: thủ thư tra các khoản phạt để thu tiền. */
class FineListTest extends LoanTestSupport {

    private long an;
    private long binh;
    private long oldest;
    private long paid;
    private long newest;

    @BeforeEach
    void createFines() {
        an = insertReader("an", UUID.randomUUID());
        binh = insertReader("binh", UUID.randomUUID());
        oldest = fineAt(an, "BC-1", "LATE", 15_000, "2027-01-01");
        paid = fineAt(binh, "BC-2", "DAMAGED", 25_000, "2027-01-02");
        newest = fineAt(an, "BC-3", "LOST", 50_000, "2027-01-03");
        jdbc.update(
                "UPDATE fine SET status = 'PAID', paid_at = '2027-01-05T09:30:00+07:00',"
                        + " paid_by = 'thuthu01' WHERE id = ?",
                paid);
    }

    private long fineAt(long readerId, String barcode, String type, long amount, String day) {
        long id = insertUnpaidFine(insertOpenLoanItem(readerId, barcode, today()), type, amount);
        jdbc.update(
                "UPDATE fine SET created_at = CAST(? AS timestamptz) WHERE id = ?",
                day + "T08:00:00+07:00",
                id);
        return id;
    }

    private ResultActions list(String query) throws Exception {
        return getJson("/api/fines" + query, librarian);
    }

    private void expectIds(String query, long... ids) throws Exception {
        ResultActions result =
                list(query)
                        .andExpect(status().isOk())
                        .andExpect(jsonPath("$.totalItems").value(ids.length))
                        .andExpect(jsonPath("$.items.length()").value(ids.length));
        for (int i = 0; i < ids.length; i++) {
            result.andExpect(jsonPath("$.items[" + i + "].id").value(ids[i]));
        }
    }

    // FR-34: mới nhất trước, đủ thông tin để biết ai, sách nào, ai đã thu.
    @Test
    void listsNewestFirstWithReaderAndBook() throws Exception {
        expectIds("", newest, paid, oldest);
        list("").andExpect(jsonPath("$.items[1].reader.id").value(binh))
                .andExpect(jsonPath("$.items[1].reader.cardNumber").value(cardNumberOf(binh)))
                .andExpect(jsonPath("$.items[1].reader.fullName").value("Độc giả binh"))
                .andExpect(jsonPath("$.items[1].book.title").value("Sách BC-2"))
                .andExpect(jsonPath("$.items[1].barcode").value("BC-2"))
                .andExpect(jsonPath("$.items[1].type").value("DAMAGED"))
                .andExpect(jsonPath("$.items[1].amount").value(25_000))
                .andExpect(jsonPath("$.items[1].status").value("PAID"))
                .andExpect(jsonPath("$.items[1].createdAt").value("2027-01-02T08:00:00+07:00"))
                .andExpect(jsonPath("$.items[1].paidAt").value("2027-01-05T09:30:00+07:00"))
                .andExpect(jsonPath("$.items[1].paidBy").value("thuthu01"));
    }

    // FR-34: lọc theo trạng thái, ví dụ chỉ khoản còn phải thu.
    @Test
    void filtersByStatus() throws Exception {
        expectIds("?status=UNPAID", newest, oldest);
        expectIds("?status=PAID", paid);
    }

    // FR-34: lọc theo độc giả bằng tên, mã thẻ hoặc email, không phân biệt hoa thường.
    @ParameterizedTest
    @CsvSource({"ĐỘC GIẢ BINH", "binh@loans", "' binh '"})
    void filtersByReaderNameOrEmail(String keyword) throws Exception {
        expectIds("?readerQuery=" + keyword, paid);
    }

    @Test
    void filtersByCardNumberCombinedWithStatus() throws Exception {
        String card = cardNumberOf(an).toLowerCase();

        expectIds("?readerQuery=" + card, newest, oldest);
        expectIds("?status=PAID&readerQuery=" + card);
    }

    // Ký tự đại diện của LIKE được tìm đúng nguyên văn, không khớp mọi độc giả.
    @Test
    void treatsWildcardsLiterally() throws Exception {
        expectIds("?readerQuery=_");
    }

    // Khoản cùng thời điểm (một lần trả tạo nhiều khoản) không được lặp hay mất giữa các trang.
    @Test
    void pagesAreStableForFinesOfTheSameInstant() throws Exception {
        jdbc.update("UPDATE fine SET created_at = '2027-01-01T08:00:00+07:00'");

        list("?size=2")
                .andExpect(jsonPath("$.totalItems").value(3))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.items[0].id").value(newest))
                .andExpect(jsonPath("$.items[1].id").value(paid));
        list("?size=2&page=1")
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].id").value(oldest));
    }

    @ParameterizedTest
    @CsvSource({"?status=LATE", "?page=-1", "?size=0"})
    void rejectsInvalidParameters(String query) throws Exception {
        list(query)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }
}
