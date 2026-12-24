package vn.library.loan;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.stream.Collectors;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** FR-26, NFR-10: lập phiếu mượn. */
class BorrowApiTest extends LoanTestSupport {

    @Autowired private PlatformTransactionManager transactions;

    // FR-26: phiếu ghi đúng người mượn, người lập, hạn trả theo quy định; bản sao rời kho.
    @Test
    void borrowingCreatesLoanAndTakesCopiesOffTheShelf() throws Exception {
        long readerId = insertReader("an", null);
        insertCopy("BR-1", "AVAILABLE");
        insertCopy("BR-2", "AVAILABLE");
        jdbc.update("UPDATE loan_rules SET loan_days = 21");

        borrow(cardNumberOf(readerId), " BR-2 ", "BR-1")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.reader.id").value(readerId))
                .andExpect(jsonPath("$.borrowedDate").value(today().toString()))
                .andExpect(jsonPath("$.createdBy").value("thuthu01"))
                .andExpect(jsonPath("$.status").value("OPEN"))
                .andExpect(jsonPath("$.overdue").value(false))
                .andExpect(jsonPath("$.items[*].barcode", Matchers.contains("BR-2", "BR-1")))
                .andExpect(jsonPath("$.items[0].dueDate").value(today().plusDays(21).toString()))
                .andExpect(jsonPath("$.items[0].renewalCount").value(0));

        assertThat(statusesOfCopies()).containsOnly("BORROWED");
        Map<String, Object> log =
                jdbc.queryForMap("SELECT username, action, entity_type, detail FROM audit_log");
        assertThat(log)
                .containsEntry("username", "thuthu01")
                .containsEntry("action", "BORROW")
                .containsEntry("entity_type", "LOAN");
        assertThat((String) log.get("detail")).contains(cardNumberOf(readerId), "BR-1", "BR-2");
    }

    // FR-26: kiểm tra lại điều kiện ở server và nêu mọi lý do; không tạo gì.
    @Test
    void ineligibleReaderGetsEveryReason() throws Exception {
        long readerId = insertReader("binh", null);
        long overdue = insertOpenLoanItem(readerId, "BR-10", today().minusDays(2));
        insertUnpaidFine(overdue, "LATE", 10_000);
        insertCopy("BR-11", "AVAILABLE");

        borrow(cardNumberOf(readerId), "BR-11")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("BORROW_NOT_ALLOWED"))
                .andExpect(
                        jsonPath(
                                "$.errors[*].code",
                                Matchers.contains("UNPAID_FINE", "HAS_OVERDUE_LOAN")));

        assertThat(loanCount()).isEqualTo(1);
    }

    // FR-26: số đang mượn cộng số mượn mới không vượt mức tối đa; vừa đủ mức thì được.
    @Test
    void limitCountsBooksAlreadyOut() throws Exception {
        long readerId = insertReader("chi", null);
        jdbc.update("UPDATE loan_rules SET max_books_student = 3");
        insertOpenLoanItem(readerId, "BR-20", today());
        insertCopy("BR-21", "AVAILABLE");
        insertCopy("BR-22", "AVAILABLE");
        insertCopy("BR-23", "AVAILABLE");

        borrow(cardNumberOf(readerId), "BR-21", "BR-22", "BR-23")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].code").value("MAX_BOOKS_REACHED"));
        borrow(cardNumberOf(readerId), "BR-21", "BR-22").andExpect(status().isCreated());
    }

    // FR-26: chỉ ra đúng dòng sai; một dòng lỗi thì cả phiếu không được tạo.
    @Test
    void oneBadCopyRejectsTheWholeLoan() throws Exception {
        String card = cardNumberOf(insertReader("dung", null));
        insertCopy("BR-30", "AVAILABLE");
        insertCopy("BR-31", "DAMAGED");
        insertCopy("BR-32", "RESERVED");

        borrow(card, "BR-30", "BR-31", "NOPE", "BR-32")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("COPY_NOT_AVAILABLE"))
                .andExpect(
                        jsonPath(
                                "$.errors[*].field",
                                Matchers.contains("barcodes[1]", "barcodes[2]", "barcodes[3]")));

        assertThat(loanCount()).isZero();
        assertThat(statusesOfCopies())
                .containsExactlyInAnyOrder("AVAILABLE", "DAMAGED", "RESERVED");
    }

    // FR-26, NFR-10: dữ liệu lệch (bản sao còn lượt mở mà ghi sẵn sàng) phải báo lỗi, không 500.
    @Test
    void copyStillOnLoanIsRejectedEvenWhenMarkedAvailable() throws Exception {
        insertOpenLoanItem(insertReader("em", null), "BR-40", today());
        jdbc.update("UPDATE book_copy SET status = 'AVAILABLE'");

        borrow(cardNumberOf(insertReader("giang", null)), "BR-40")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("COPY_NOT_AVAILABLE"))
                .andExpect(jsonPath("$.errors[0].field").value("barcodes[0]"));

        assertThat(loanCount()).isEqualTo(1);
    }

    // FR-26: quét một cuốn hai lần là lỗi nhập, kể cả khác hoa thường hay thừa khoảng trắng.
    @Test
    void repeatedBarcodeIsRejected() throws Exception {
        String card = cardNumberOf(insertReader("hai", null));
        insertCopy("BR-50", "AVAILABLE");

        borrow(card, "BR-50", " br-50 ")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[0].field").value("barcodes[1]"));

        assertThat(loanCount()).isZero();
    }

    // FR-26: thiếu mã thẻ hoặc không có cuốn nào là dữ liệu sai; thẻ không tồn tại là 404.
    @Test
    void emptyRequestAndUnknownCardAreRejected() throws Exception {
        String card = cardNumberOf(insertReader("khanh", null));

        borrow(card)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("barcodes"));
        borrow(card, " ")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("barcodes[0]"));
        borrow("", "BR-60")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("cardNumber"));
        borrow("DG999999", "BR-60").andExpect(status().isNotFound());
    }

    // FR-26, NFR-10: hai thủ thư cho hai người mượn cùng một bản sao, chỉ một người được.
    @Test
    void sameCopyGoesToOnlyOneOfTwoConcurrentLoans() throws Exception {
        String first = cardNumberOf(insertReader("lan", null));
        String second = cardNumberOf(insertReader("minh", null));
        insertCopy("BR-70", "AVAILABLE");

        List<String> results =
                borrowTogether(
                        List.of(first, second),
                        List.of(new String[] {"BR-70"}, new String[] {"BR-70"}));

        assertThat(results).containsExactlyInAnyOrder("201", "400 COPY_NOT_AVAILABLE");
        assertThat(loanCount()).isEqualTo(1);
    }

    // FR-26, NFR-10: hai phiếu của cùng độc giả không được cộng lại vượt mức tối đa.
    @Test
    void concurrentLoansOfOneReaderCannotExceedTheLimit() throws Exception {
        String card = cardNumberOf(insertReader("nam", null));
        for (int i = 1; i <= 6; i++) {
            insertCopy("BR-8" + i, "AVAILABLE");
        }

        List<String> results =
                borrowTogether(
                        List.of(card, card),
                        List.of(
                                new String[] {"BR-81", "BR-82", "BR-83"},
                                new String[] {"BR-84", "BR-85", "BR-86"}));

        assertThat(results).containsExactlyInAnyOrder("201", "400 BORROW_NOT_ALLOWED");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM loan_item", Integer.class))
                .isEqualTo(3);
    }

    /**
     * Khóa mọi đầu sách để cả hai yêu cầu cùng dừng giữa giao dịch rồi mới thả: chắc chắn hai giao
     * dịch chồng nhau, không phụ thuộc may rủi về thời điểm.
     */
    private List<String> borrowTogether(List<String> cards, List<String[]> barcodes)
            throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(cards.size());
        try {
            List<Future<String>> calls = new ArrayList<>();
            new TransactionTemplate(transactions)
                    .executeWithoutResult(
                            tx -> {
                                jdbc.queryForList("SELECT id FROM book FOR UPDATE");
                                for (int i = 0; i < cards.size(); i++) {
                                    String card = cards.get(i);
                                    String[] wanted = barcodes.get(i);
                                    calls.add(pool.submit(() -> outcome(borrow(card, wanted))));
                                }
                                awaitBlocked(cards.size());
                            });
            List<String> results = new ArrayList<>();
            for (Future<String> call : calls) {
                results.add(call.get());
            }
            return results;
        } finally {
            pool.shutdown();
        }
    }

    private void awaitBlocked(int expected) {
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

    private static String outcome(ResultActions result) throws Exception {
        var response = result.andReturn().getResponse();
        if (response.getStatus() == 201) {
            return "201";
        }
        String code = JsonPath.read(response.getContentAsString(), "$.code");
        return response.getStatus() + " " + code;
    }

    private ResultActions borrow(String cardNumber, String... barcodes) throws Exception {
        String list =
                Arrays.stream(barcodes)
                        .map(barcode -> "\"" + barcode + "\"")
                        .collect(Collectors.joining(",", "[", "]"));
        return postJson(
                "/api/loans",
                librarian,
                "{\"cardNumber\":\"" + cardNumber + "\",\"barcodes\":" + list + "}");
    }

    private int loanCount() {
        return jdbc.queryForObject("SELECT count(*) FROM loan", Integer.class);
    }

    private List<String> statusesOfCopies() {
        return jdbc.queryForList("SELECT status FROM book_copy", String.class);
    }
}
