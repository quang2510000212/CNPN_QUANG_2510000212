package vn.library.fine;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;
import vn.library.loan.LoanTestSupport;

/** FR-35: thủ thư thu tiền một khoản phạt. */
class PayFineTest extends LoanTestSupport {

    private long readerId;
    private long fineId;

    @BeforeEach
    void createFine() {
        readerId = insertReader("nop-phat", UUID.randomUUID());
        fineId = insertUnpaidFine(insertOpenLoanItem(readerId, "BC-1", today()), "LATE", 15_000);
    }

    private ResultActions pay(long id, String token) throws Exception {
        return postJson("/api/fines/" + id + "/pay", token, null);
    }

    private String fineRow() {
        return jdbc.queryForObject(
                "SELECT status || ' ' || coalesce(paid_by, '-') FROM fine WHERE id = ?",
                String.class,
                fineId);
    }

    private List<String> auditRows() {
        return jdbc.queryForList(
                "SELECT username || ' ' || action || ' ' || entity_type || ' ' || entity_id"
                        + " || ' | ' || detail FROM audit_log",
                String.class);
    }

    // FR-35, FR-10: ghi thời điểm và người thu lấy từ token, kèm một dòng nhật ký.
    @Test
    void recordsWhoCollectedAndWhen() throws Exception {
        pay(fineId, librarian)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(fineId))
                .andExpect(jsonPath("$.status").value("PAID"))
                .andExpect(jsonPath("$.amount").value(15_000))
                .andExpect(jsonPath("$.paidBy").value("thuthu01"))
                .andExpect(jsonPath("$.paidAt").isNotEmpty())
                .andExpect(jsonPath("$.reader.id").value(readerId));

        assertThat(fineRow()).isEqualTo("PAID thuthu01");
        assertThat(auditRows())
                .containsExactly(
                        "thuthu01 PAY_FINE FINE "
                                + fineId
                                + " | Thu 15000 đồng, LATE, thẻ "
                                + cardNumberOf(readerId)
                                + ", sách BC-1");
    }

    // FR-35: khoản đã thu trả 409, giữ nguyên người thu đầu tiên.
    @Test
    void secondPaymentIsRejected() throws Exception {
        pay(fineId, librarian).andExpect(status().isOk());

        pay(fineId, sign(claims("LIBRARIAN").claim("preferred_username", "thuthu02")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("FINE_ALREADY_PAID"));

        assertThat(fineRow()).isEqualTo("PAID thuthu01");
        assertThat(auditRows()).hasSize(1);
    }

    @Test
    void unknownFineIsNotFound() throws Exception {
        pay(999_999, librarian)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));

        assertThat(auditRows()).isEmpty();
    }

    // FR-35: hai người thu cùng lúc thì chỉ một lần được ghi.
    @Test
    void concurrentPaymentsRecordOnlyOne() throws Exception {
        CyclicBarrier start = new CyclicBarrier(2);
        List<CompletableFuture<Integer>> results = new ArrayList<>();
        try (ExecutorService pool = Executors.newFixedThreadPool(2)) {
            for (int i = 0; i < 2; i++) {
                results.add(
                        CompletableFuture.supplyAsync(
                                () -> {
                                    try {
                                        start.await();
                                        return pay(fineId, librarian)
                                                .andReturn()
                                                .getResponse()
                                                .getStatus();
                                    } catch (Exception e) {
                                        throw new IllegalStateException(e);
                                    }
                                },
                                pool));
            }
        }

        assertThat(results.stream().map(CompletableFuture::join).toList())
                .containsExactlyInAnyOrder(200, 409);
        assertThat(auditRows()).hasSize(1);
    }
}
