package vn.library.loan;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** FR-33: độc giả tự gia hạn. */
class RenewApiTest extends LoanTestSupport {

    @Autowired private PlatformTransactionManager transactions;

    private final UUID account = UUID.randomUUID();
    private final String reader = readerToken(account);

    // FR-33: hạn mới tính từ hạn cũ, không phải từ hôm nay; ghi nhật ký RENEW.
    @Test
    void renewingExtendsFromTheOldDueDate() throws Exception {
        long item = insertOpenLoanItem(insertReader("an", account), "RN-1", today().plusDays(3));
        jdbc.update("UPDATE loan_rules SET loan_days = 10");

        renew(item)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(item))
                .andExpect(jsonPath("$.dueDate").value(today().plusDays(13).toString()))
                .andExpect(jsonPath("$.renewalCount").value(1));

        Map<String, Object> log =
                jdbc.queryForMap("SELECT action, entity_type, entity_id, detail FROM audit_log");
        assertThat(log)
                .containsEntry("action", "RENEW")
                .containsEntry("entity_type", "LOAN_ITEM")
                .containsEntry("entity_id", String.valueOf(item))
                .containsEntry(
                        "detail",
                        "RN-1: hạn trả " + today().plusDays(3) + " → " + today().plusDays(13));
    }

    // FR-33: ngày đến hạn vẫn gia hạn được, và cuốn khác quá hạn không chặn cuốn này.
    @Test
    void dueTodayIsStillRenewableDespiteAnotherOverdueBook() throws Exception {
        long readerId = insertReader("binh", account);
        insertOpenLoanItem(readerId, "RN-10", today().minusDays(1));
        long item = insertOpenLoanItem(readerId, "RN-11", today());

        renew(item).andExpect(status().isOk());
    }

    // FR-33, FSD mục 5: nêu mọi lý do từ chối; không đổi gì.
    @Test
    void everyReasonIsReported() throws Exception {
        long readerId = insertReader("chi", account);
        jdbc.update(
                "UPDATE reader SET status = 'LOCKED', card_expiry_date = ? WHERE id = ?",
                today().minusDays(1),
                readerId);
        long item = insertOpenLoanItem(readerId, "RN-20", today().minusDays(1));
        jdbc.update("UPDATE loan_item SET renewal_count = 1 WHERE id = ?", item);
        insertUnpaidFine(item, "LATE", 5000);

        renew(item)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("RENEW_NOT_ALLOWED"))
                .andExpect(
                        jsonPath(
                                "$.errors[*].code",
                                Matchers.contains(
                                        "CARD_LOCKED",
                                        "CARD_EXPIRED",
                                        "UNPAID_FINE",
                                        "ITEM_OVERDUE",
                                        "MAX_RENEWALS_REACHED")));

        assertThat(dueDateOf(item)).isEqualTo(today().minusDays(1));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM audit_log", Integer.class)).isZero();
    }

    // FR-33: sách đã trả thì không gia hạn, và không báo thêm "quá hạn" cho sách đã nằm ở kho.
    @Test
    void returnedItemCannotBeRenewed() throws Exception {
        long item =
                insertOpenLoanItem(insertReader("dung", account), "RN-30", today().minusDays(4));
        jdbc.update(
                "UPDATE loan_item SET returned_at = now(), return_condition = 'GOOD',"
                        + " returned_by = 'thuthu01' WHERE id = ?",
                item);

        renew(item)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[*].code", Matchers.contains("ITEM_RETURNED")));
    }

    // FR-33, NFR-05: lượt của người khác, lượt không có và tài khoản không hồ sơ trả lời như nhau.
    @Test
    void foreignMissingAndProfilelessAllLookTheSame() throws Exception {
        long foreign = insertOpenLoanItem(insertReader("em", null), "RN-40", today());
        String withoutProfile = readerToken(UUID.randomUUID());
        List<String> bodies = new ArrayList<>();
        bodies.add(notFoundBody(foreign, withoutProfile));
        insertReader("giang", account);
        bodies.add(notFoundBody(foreign, reader));
        bodies.add(notFoundBody(999_999_999L, reader));

        assertThat(bodies).containsOnly(bodies.get(0));
        assertThat(dueDateOf(foreign)).isEqualTo(today());
    }

    // FR-33, NFR-10: bấm gia hạn hai lần cùng lúc không vượt số lần tối đa.
    @Test
    void doublePressRenewsOnlyOnce() throws Exception {
        long item = insertOpenLoanItem(insertReader("hai", account), "RN-50", today());

        List<String> results =
                whileItemLocked(item, () -> outcome(renew(item)), () -> outcome(renew(item)));

        assertThat(results).containsExactlyInAnyOrder("200", "400 RENEW_NOT_ALLOWED");
        assertThat(dueDateOf(item)).isEqualTo(today().plusDays(14));
        assertThat(renewalCountOf(item)).isEqualTo(1);
    }

    // FR-33, NFR-10: đang trả sách thì lần gia hạn đến sau phải thấy sách đã trả.
    @Test
    void renewalArrivingDuringAReturnIsRejected() throws Exception {
        long item = insertOpenLoanItem(insertReader("khanh", account), "RN-60", today());

        List<String> results =
                whileItemLocked(item, () -> outcome(giveBack(item)), () -> outcome(renew(item)));

        assertThat(results).containsExactly("200", "400 RENEW_NOT_ALLOWED");
        assertThat(dueDateOf(item)).isEqualTo(today());
        assertThat(renewalCountOf(item)).isZero();
    }

    // FR-33, NFR-10: gia hạn đến trước thì cả hai đều xong, không khóa chéo với trả sách.
    @Test
    void returnArrivingDuringARenewalWaitsForIt() throws Exception {
        long item = insertOpenLoanItem(insertReader("lan", account), "RN-70", today());

        List<String> results =
                whileItemLocked(item, () -> outcome(renew(item)), () -> outcome(giveBack(item)));

        assertThat(results).containsExactly("200", "200");
        assertThat(renewalCountOf(item)).isEqualTo(1);
    }

    /**
     * Giữ khóa lượt mượn, gửi lần lượt hai yêu cầu (yêu cầu trước đã dừng ở khóa mới gửi yêu cầu
     * sau) rồi mới thả.
     */
    private List<String> whileItemLocked(
            long itemId, Callable<String> first, Callable<String> second) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            List<Future<String>> calls = new ArrayList<>();
            new TransactionTemplate(transactions)
                    .executeWithoutResult(
                            tx -> {
                                jdbc.queryForList(
                                        "SELECT id FROM loan_item WHERE id = ? FOR UPDATE", itemId);
                                calls.add(pool.submit(first));
                                awaitBlocked(1);
                                calls.add(pool.submit(second));
                                awaitBlocked(2);
                            });
            return List.of(calls.get(0).get(), calls.get(1).get());
        } finally {
            pool.shutdown();
        }
    }

    private static String outcome(ResultActions result) throws Exception {
        var response = result.andReturn().getResponse();
        if (response.getStatus() == 200) {
            return "200";
        }
        return response.getStatus() + " " + JsonPath.read(response.getContentAsString(), "$.code");
    }

    private ResultActions renew(long itemId) throws Exception {
        return postJson("/api/me/loan-items/" + itemId + "/renew", reader, null);
    }

    private ResultActions giveBack(long itemId) throws Exception {
        return postJson(
                "/api/returns",
                librarian,
                "{\"items\":[{\"loanItemId\":" + itemId + ",\"condition\":\"GOOD\"}]}");
    }

    private String notFoundBody(long itemId, String token) throws Exception {
        return postJson("/api/me/loan-items/" + itemId + "/renew", token, null)
                .andExpect(status().isNotFound())
                .andReturn()
                .getResponse()
                .getContentAsString();
    }

    private LocalDate dueDateOf(long itemId) {
        return jdbc.queryForObject(
                "SELECT due_date FROM loan_item WHERE id = ?", LocalDate.class, itemId);
    }

    private int renewalCountOf(long itemId) {
        return jdbc.queryForObject(
                "SELECT renewal_count FROM loan_item WHERE id = ?", Integer.class, itemId);
    }
}
