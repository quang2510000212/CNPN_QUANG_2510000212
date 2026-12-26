package vn.library.loan;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.Connection;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import javax.sql.DataSource;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.ResultActions;

/** FR-29: nhận trả sách và tính phạt. Số liệu theo test-plan mục 4. */
class ReturnApiTest extends LoanTestSupport {

    @Autowired private DataSource dataSource;

    private long readerId;

    @BeforeEach
    void createReader() {
        readerId = insertReader("tra-sach", UUID.randomUUID());
    }

    private static String line(long loanItemId, String condition) {
        return "{\"loanItemId\":" + loanItemId + ",\"condition\":\"" + condition + "\"}";
    }

    private ResultActions giveBack(String... lines) throws Exception {
        return postJson("/api/returns", librarian, "{\"items\":[" + String.join(",", lines) + "]}");
    }

    private long loanItem(String barcode, int daysLate) {
        return insertOpenLoanItem(readerId, barcode, today().minusDays(daysLate));
    }

    private void setPrice(String barcode, long price) {
        jdbc.update("UPDATE book SET price = ? WHERE isbn = ?", price, barcode);
    }

    private String copyStatus(String barcode) {
        return jdbc.queryForObject(
                "SELECT status FROM book_copy WHERE barcode = ?", String.class, barcode);
    }

    private List<String> fines() {
        return jdbc.queryForList(
                "SELECT type || ' ' || amount || ' ' || status FROM fine ORDER BY id",
                String.class);
    }

    private int count(String sql) {
        return jdbc.queryForObject("SELECT count(*) FROM " + sql, Integer.class);
    }

    // FR-29: trả đúng hạn hoặc trước hạn, sách tốt: không phạt, bản sao mượn được ngay.
    @ParameterizedTest
    @CsvSource({"0", "-5"})
    void onTimeGoodReturnChargesNothing(int daysLate) throws Exception {
        long itemId = loanItem("BC-1", daysLate);

        giveBack(line(itemId, "GOOD"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].id").value(itemId))
                .andExpect(jsonPath("$.items[0].returnCondition").value("GOOD"))
                .andExpect(jsonPath("$.items[0].returnedAt").isNotEmpty())
                .andExpect(jsonPath("$.fines").isEmpty())
                .andExpect(jsonPath("$.totalFine").value(0));

        assertThat(fines()).isEmpty();
        assertThat(copyStatus("BC-1")).isEqualTo("AVAILABLE");
    }

    // FR-29: hạn 18/01, trả 21/01 là trễ 3 ngày × 5.000.
    @Test
    void lateReturnChargesPerDay() throws Exception {
        long itemId = loanItem("BC-1", 3);

        giveBack(line(itemId, "GOOD"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].overdueDays").value(3))
                .andExpect(jsonPath("$.fines.length()").value(1))
                .andExpect(jsonPath("$.fines[0].type").value("LATE"))
                .andExpect(jsonPath("$.fines[0].amount").value(15_000))
                .andExpect(jsonPath("$.fines[0].status").value("UNPAID"))
                .andExpect(jsonPath("$.fines[0].reader.cardNumber").value(cardNumberOf(readerId)))
                .andExpect(jsonPath("$.fines[0].book.title").value("Sách BC-1"))
                .andExpect(jsonPath("$.fines[0].barcode").value("BC-1"))
                .andExpect(jsonPath("$.fines[0].createdAt").isNotEmpty())
                .andExpect(jsonPath("$.fines[0].paidAt").isEmpty())
                .andExpect(jsonPath("$.totalFine").value(15_000));
    }

    // FR-29: vừa trễ vừa hỏng là hai khoản riêng; bản sao hỏng không cho mượn lại.
    @Test
    void lateAndDamagedCreatesTwoFines() throws Exception {
        long itemId = loanItem("BC-1", 3);
        setPrice("BC-1", 100_000);

        giveBack(line(itemId, "DAMAGED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalFine").value(65_000));

        assertThat(fines()).containsExactly("LATE 15000 UNPAID", "DAMAGED 50000 UNPAID");
        assertThat(copyStatus("BC-1")).isEqualTo("DAMAGED");
    }

    // FR-29: giá 75.001 × 0,5 = 37.500,5, làm tròn nửa lên.
    @Test
    void damageFineRoundsHalfUp() throws Exception {
        long itemId = loanItem("BC-1", 0);
        setPrice("BC-1", 75_001);

        giveBack(line(itemId, "DAMAGED")).andExpect(jsonPath("$.totalFine").value(37_501));

        assertThat(fines()).containsExactly("DAMAGED 37501 UNPAID");
    }

    // FR-29: mất đúng hạn chỉ phạt giá × lostFineRate.
    @Test
    void lostOnTimeChargesThePrice() throws Exception {
        long itemId = loanItem("BC-1", 0);
        setPrice("BC-1", 100_000);

        giveBack(line(itemId, "LOST")).andExpect(jsonPath("$.totalFine").value(100_000));

        assertThat(fines()).containsExactly("LOST 100000 UNPAID");
        assertThat(copyStatus("BC-1")).isEqualTo("LOST");
    }

    // FR-29: số tiền bằng 0 thì không tạo khoản phạt.
    @Test
    void zeroAmountsAreNotRecorded() throws Exception {
        jdbc.update("UPDATE loan_rules SET fine_per_day = 0, damage_fine_rate = 0");
        long itemId = loanItem("BC-1", 3);

        giveBack(line(itemId, "DAMAGED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalFine").value(0));

        assertThat(fines()).isEmpty();
    }

    // FR-29: phạt theo quy định tại lúc trả, không theo lúc mượn.
    @Test
    void usesTheRulesInForceAtReturnTime() throws Exception {
        long itemId = loanItem("BC-1", 2);
        jdbc.update("UPDATE loan_rules SET fine_per_day = 7000");

        giveBack(line(itemId, "GOOD")).andExpect(jsonPath("$.totalFine").value(14_000));
    }

    // FR-10, FR-29: ghi người nhận, thời điểm trả và nhật ký RETURN cho từng cuốn.
    @Test
    void recordsWhoReceivedEachBook() throws Exception {
        long first = loanItem("BC-1", 3);
        long second =
                insertOpenLoanItem(insertReader("nguoi-khac", UUID.randomUUID()), "BC-2", today());

        giveBack(line(second, "GOOD"), line(first, "GOOD"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.totalFine").value(15_000));

        assertThat(
                        jdbc.queryForList(
                                "SELECT returned_by FROM loan_item WHERE returned_at IS NOT NULL",
                                String.class))
                .containsExactly("thuthu01", "thuthu01");
        assertThat(
                        jdbc.queryForList(
                                "SELECT username || ' ' || action || ' ' || entity_type || ' '"
                                        + " || entity_id || ' | ' || detail FROM audit_log",
                                String.class))
                .containsExactlyInAnyOrder(
                        "thuthu01 RETURN LOAN_ITEM " + first + " | BC-1: GOOD, phạt 15000 đồng",
                        "thuthu01 RETURN LOAN_ITEM " + second + " | BC-2: GOOD, phạt 0 đồng");
    }

    // FR-29: trả lần hai bị từ chối, không tính phạt lại.
    @Test
    void secondReturnIsRejected() throws Exception {
        long itemId = loanItem("BC-1", 3);
        giveBack(line(itemId, "GOOD")).andExpect(status().isOk());

        giveBack(line(itemId, "LOST"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("ALREADY_RETURNED"))
                .andExpect(jsonPath("$.errors[0].field").value("items[0].loanItemId"));

        assertThat(fines()).containsExactly("LATE 15000 UNPAID");
        assertThat(copyStatus("BC-1")).isEqualTo("AVAILABLE");
    }

    // FR-29: một cuốn lỗi thì hủy cả lần trả.
    @Test
    void oneBadLineCancelsTheWholeReturn() throws Exception {
        long returned = loanItem("BC-1", 0);
        giveBack(line(returned, "GOOD")).andExpect(status().isOk());
        long open = loanItem("BC-2", 3);

        giveBack(line(open, "DAMAGED"), line(returned, "GOOD"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("items[1].loanItemId"));
        giveBack(line(open, "DAMAGED"), line(999_999, "GOOD"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));

        assertThat(count("loan_item WHERE returned_at IS NULL")).isEqualTo(1);
        assertThat(copyStatus("BC-2")).isEqualTo("BORROWED");
        assertThat(fines()).isEmpty();
        assertThat(count("audit_log")).isEqualTo(1);
    }

    @Test
    void rejectsMalformedRequests() throws Exception {
        long itemId = loanItem("BC-1", 0);

        giveBack()
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("items"));
        postJson("/api/returns", librarian, "{}").andExpect(status().isBadRequest());
        giveBack("null").andExpect(status().isBadRequest());
        giveBack("{\"condition\":\"GOOD\"}")
                .andExpect(jsonPath("$.errors[0].field").value("items[0].loanItemId"));
        giveBack("{\"loanItemId\":" + itemId + "}")
                .andExpect(jsonPath("$.errors[0].field").value("items[0].condition"));
        giveBack(line(itemId, "BROKEN")).andExpect(status().isBadRequest());
        giveBack(line(itemId, "GOOD"), line(itemId, "LOST"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[0].field").value("items[1].loanItemId"));

        assertThat(count("loan_item WHERE returned_at IS NULL")).isEqualTo(1);
    }

    // NFR-10, FR-29: hai thủ thư trả cùng lúc, kể cả chọn theo thứ tự ngược nhau và sách của hai
    // độc giả: đúng một lần thành công, phạt tính một lần, không khóa chéo thành lỗi 500.
    @Test
    void concurrentReturnsChargeOnlyOnce() throws Exception {
        long first = loanItem("BC-1", 3);
        long second =
                insertOpenLoanItem(
                        insertReader("nguoi-hai", UUID.randomUUID()), "BC-2", today().minusDays(3));
        int callers = 6;
        CyclicBarrier start = new CyclicBarrier(callers);
        List<CompletableFuture<Integer>> results = new ArrayList<>();
        try (ExecutorService pool = Executors.newFixedThreadPool(callers)) {
            for (int i = 0; i < callers; i++) {
                boolean reversed = i % 2 == 1;
                results.add(
                        CompletableFuture.supplyAsync(
                                () -> {
                                    try {
                                        start.await();
                                        String a = line(reversed ? second : first, "GOOD");
                                        String b = line(reversed ? first : second, "GOOD");
                                        return giveBack(a, b).andReturn().getResponse().getStatus();
                                    } catch (Exception e) {
                                        throw new IllegalStateException(e);
                                    }
                                },
                                pool));
            }
        }

        List<Integer> statuses = results.stream().map(CompletableFuture::join).toList();

        assertThat(statuses)
                .containsOnlyOnce(200)
                .filteredOn(code -> code != 200)
                .containsOnly(400);
        assertThat(fines()).containsExactly("LATE 15000 UNPAID", "LATE 15000 UNPAID");
        assertThat(count("audit_log")).isEqualTo(2);
    }

    // NFR-10: trạng thái trả được đọc sau khi khóa, nên thấy kết quả của giao dịch xong ngay trước.
    @Test
    void waitsForTheReaderLockAndSeesTheCommittedReturn() throws Exception {
        long itemId = loanItem("BC-1", 3);

        try (Connection other = dataSource.getConnection();
                Statement statement = other.createStatement()) {
            other.setAutoCommit(false);
            statement.execute("SELECT id FROM reader WHERE id = " + readerId + " FOR UPDATE");
            CompletableFuture<Integer> result =
                    CompletableFuture.supplyAsync(
                            () -> {
                                try {
                                    return giveBack(line(itemId, "GOOD"))
                                            .andReturn()
                                            .getResponse()
                                            .getStatus();
                                } catch (Exception e) {
                                    throw new IllegalStateException(e);
                                }
                            });
            awaitBlockedQuery();
            statement.execute(
                    "UPDATE loan_item SET returned_at = now(), return_condition = 'GOOD',"
                            + " returned_by = 'khac' WHERE id = "
                            + itemId);
            other.commit();

            assertThat(result.get(10, TimeUnit.SECONDS)).isEqualTo(400);
        }
        assertThat(fines()).isEmpty();
    }

    private void awaitBlockedQuery() throws InterruptedException {
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
        while (count("pg_stat_activity WHERE wait_event_type = 'Lock'") == 0) {
            assertThat(System.nanoTime()).as("Lần trả phải chờ khóa độc giả").isLessThan(deadline);
            Thread.sleep(20);
        }
    }
}
