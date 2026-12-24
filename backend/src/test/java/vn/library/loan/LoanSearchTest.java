package vn.library.loan;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.test.web.servlet.ResultActions;

/** FR-27: tra cứu phiếu mượn và đặt trước. */
class LoanSearchTest extends LoanTestSupport {

    // FR-27: phiếu đếm đủ mọi cuốn kể cả đã trả; còn một cuốn chưa trả thì phiếu còn mở.
    @Test
    void listShowsNewestFirstWithStatusAndCounts() throws Exception {
        long reader = insertReader("an", null);
        long older = loanOf(insertOpenLoanItem(reader, "LS-1", today().minusDays(1)));
        addItem(older, "LS-2", today().minusDays(1));
        giveBack(addItem(older, "LS-3", today().minusDays(1)));
        long newerItem = insertOpenLoanItem(reader, "LS-4", today().plusDays(10));
        giveBack(newerItem);

        search().andExpect(status().isOk())
                .andExpect(jsonPath("$.totalItems").value(2))
                .andExpect(jsonPath("$.items[0].id").value(loanOf(newerItem)))
                .andExpect(jsonPath("$.items[0].status").value("RETURNED"))
                .andExpect(jsonPath("$.items[0].overdue").value(false))
                .andExpect(jsonPath("$.items[0].itemCount").value(1))
                .andExpect(jsonPath("$.items[1].id").value(older))
                .andExpect(jsonPath("$.items[1].status").value("OPEN"))
                .andExpect(jsonPath("$.items[1].overdue").value(true))
                .andExpect(jsonPath("$.items[1].itemCount").value(3))
                .andExpect(jsonPath("$.items[1].createdBy").value("thuthu01"))
                .andExpect(jsonPath("$.items[1].reader.id").value(reader))
                .andExpect(jsonPath("$.items[1].reader.cardNumber").value(cardNumberOf(reader)))
                .andExpect(jsonPath("$.items[1].items").doesNotExist());
    }

    // FR-27: lọc trạng thái, quá hạn và độc giả cùng lúc; phiếu đã trả trễ không còn là quá hạn.
    @Test
    void filtersCombine() throws Exception {
        long an = insertReader("an", null);
        long binh = insertReader("binh", null);
        long anOverdue = loanOf(insertOpenLoanItem(an, "LS-10", today().minusDays(1)));
        long anDueToday = loanOf(insertOpenLoanItem(an, "LS-11", today()));
        long anReturnedLate = insertOpenLoanItem(an, "LS-12", today().minusDays(5));
        giveBack(anReturnedLate);
        insertOpenLoanItem(binh, "LS-13", today().minusDays(1));

        search("readerQuery", "an@loans", "status", "OPEN", "overdue", "true")
                .andExpect(jsonPath("$.totalItems").value(1))
                .andExpect(jsonPath("$.items[0].id").value(anOverdue));
        search("readerQuery", "an@loans", "overdue", "false")
                .andExpect(
                        jsonPath(
                                "$.items[*].id",
                                Matchers.containsInAnyOrder(
                                        (int) anDueToday, (int) loanOf(anReturnedLate))));
        search("readerQuery", "an@loans", "status", "RETURNED")
                .andExpect(jsonPath("$.totalItems").value(1))
                .andExpect(jsonPath("$.items[0].id").value(loanOf(anReturnedLate)));
        search("overdue", "true").andExpect(jsonPath("$.totalItems").value(2));
        search("status", "RETURNED", "overdue", "true")
                .andExpect(jsonPath("$.totalItems").value(0));
    }

    // FR-27: tìm theo tên, mã thẻ, email, không phân biệt hoa thường.
    @Test
    void readerQueryMatchesNameCardAndEmail() throws Exception {
        long reader = insertReader("chi", null);
        insertOpenLoanItem(reader, "LS-20", today());
        insertOpenLoanItem(insertReader("dung", null), "LS-21", today());

        for (String query :
                new String[] {"độc giả CHI", cardNumberOf(reader).toLowerCase(), "CHI@loans"}) {
            search("readerQuery", query)
                    .andExpect(jsonPath("$.totalItems").value(1))
                    .andExpect(jsonPath("$.items[0].reader.id").value(reader));
        }
    }

    // FR-27: % và _ là chữ người dùng gõ, không phải ký tự đại diện.
    @Test
    void wildcardCharactersAreSearchedLiterally() throws Exception {
        insertOpenLoanItem(insertReader("em", null), "LS-30", today());
        long special = insertReader("a_b%c", null);
        insertOpenLoanItem(special, "LS-31", today());

        for (String query : new String[] {"_", "%", "a_b%c"}) {
            search("readerQuery", query)
                    .andExpect(jsonPath("$.totalItems").value(1))
                    .andExpect(jsonPath("$.items[0].reader.id").value(special));
        }
    }

    // FR-27: tổng số đúng trên mọi trang, không trùng không sót giữa các trang cùng ngày.
    @Test
    void pagesAreStableAndCountEveryMatch() throws Exception {
        long reader = insertReader("giang", null);
        long first = loanOf(insertOpenLoanItem(reader, "LS-40", today()));
        long second = loanOf(insertOpenLoanItem(reader, "LS-41", today()));
        long third = loanOf(insertOpenLoanItem(reader, "LS-42", today()));

        search("size", "2")
                .andExpect(jsonPath("$.totalItems").value(3))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.items[*].id", Matchers.contains((int) third, (int) second)));
        search("size", "2", "page", "1")
                .andExpect(jsonPath("$.items[*].id", Matchers.contains((int) first)));
    }

    // FR-27: xem một phiếu thấy từng cuốn; phiếu không có là 404.
    @Test
    void detailListsEveryItem() throws Exception {
        long reader = insertReader("hai", null);
        long loan = loanOf(insertOpenLoanItem(reader, "LS-50", today().minusDays(2)));
        giveBack(addItem(loan, "LS-51", today()));

        getJson("/api/loans/" + loan, librarian)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("OPEN"))
                .andExpect(jsonPath("$.overdue").value(true))
                .andExpect(jsonPath("$.reader.fullName").value("Độc giả hai"))
                .andExpect(jsonPath("$.items[*].barcode", Matchers.contains("LS-50", "LS-51")))
                .andExpect(jsonPath("$.items[0].overdueDays").value(2))
                .andExpect(jsonPath("$.items[1].returnCondition").value("GOOD"));
        getJson("/api/loans/999999999", librarian).andExpect(status().isNotFound());
    }

    // FR-27: đặt trước làm ở Sprint 4, trước mắt là trang rỗng cho mọi trạng thái hợp lệ.
    @ParameterizedTest
    @ValueSource(strings = {"", "?status=WAITING", "?status=READY&page=3&size=5"})
    void reservationsAreAnEmptyPage(String query) throws Exception {
        getJson("/api/reservations" + query, librarian)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items").isEmpty())
                .andExpect(jsonPath("$.totalItems").value(0));
    }

    // FR-27: tham số sai phải báo lỗi, không âm thầm trả danh sách.
    @ParameterizedTest
    @ValueSource(
            strings = {
                "/api/reservations?status=DONE",
                "/api/reservations?size=0",
                "/api/loans?status=LATE",
                "/api/loans?overdue=maybe",
                "/api/loans?page=-1"
            })
    void invalidParameterIsRejected(String url) throws Exception {
        getJson(url, librarian)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    private ResultActions search(String... params) throws Exception {
        var request = get("/api/loans");
        for (int i = 0; i < params.length; i += 2) {
            request.param(params[i], params[i + 1]);
        }
        return mockMvc.perform(withToken(request, librarian));
    }

    private long loanOf(long itemId) {
        return jdbc.queryForObject(
                "SELECT loan_id FROM loan_item WHERE id = ?", Long.class, itemId);
    }

    private long addItem(long loanId, String barcode, LocalDate dueDate) {
        return jdbc.queryForObject(
                "INSERT INTO loan_item (loan_id, copy_id, due_date) VALUES (?, ?, ?) RETURNING id",
                Long.class,
                loanId,
                insertCopy(barcode, "BORROWED"),
                dueDate);
    }

    private void giveBack(long itemId) {
        jdbc.update(
                "UPDATE loan_item SET returned_at = now(), return_condition = 'GOOD',"
                        + " returned_by = 'thuthu01' WHERE id = ?",
                itemId);
    }
}
