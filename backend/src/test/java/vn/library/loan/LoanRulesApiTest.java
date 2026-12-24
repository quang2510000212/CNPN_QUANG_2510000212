package vn.library.loan;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** FR-24: xem và sửa quy định mượn. */
class LoanRulesApiTest extends LoanTestSupport {

    private static final String URL = "/api/loan-rules";

    private final String admin = sign(claims("ADMIN").claim("preferred_username", "quanly01"));

    // FR-24: mọi người đã đăng nhập, kể cả độc giả, xem được quy định đang áp dụng.
    @Test
    void readerSeesCurrentRules() throws Exception {
        getJson(URL, readerToken(UUID.randomUUID()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.loanDays").value(14))
                .andExpect(jsonPath("$.maxBooksStudent").value(5))
                .andExpect(jsonPath("$.maxBooksLecturer").value(10))
                .andExpect(jsonPath("$.finePerDay").value(5000))
                .andExpect(jsonPath("$.damageFineRate").value(0.5))
                .andExpect(jsonPath("$.lostFineRate").value(1.0))
                .andExpect(jsonPath("$.holdDays").value(3))
                .andExpect(jsonPath("$.maxRenewals").value(1));
    }

    // FR-24, FR-10: lưu đủ 8 giá trị; nhật ký cho biết ai đổi, từ bao nhiêu sang bao nhiêu.
    @Test
    void savingStoresAllRulesAndLogsOldAndNewValues() throws Exception {
        Map<String, Object> wanted = rules();
        wanted.put("loanDays", 21);
        wanted.put("damageFineRate", 0.125);

        putJson(URL, admin, json(wanted))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.loanDays").value(21))
                .andExpect(jsonPath("$.damageFineRate").value(0.125));

        getJson(URL, librarian).andExpect(jsonPath("$.loanDays").value(21));
        Map<String, Object> log =
                jdbc.queryForMap("SELECT username, action, entity_type, detail FROM audit_log");
        assertThat(log)
                .containsEntry("username", "quanly01")
                .containsEntry("action", "UPDATE")
                .containsEntry("entity_type", "LOAN_RULES")
                .containsEntry("detail", "Số ngày mượn: 14 → 21; Tỷ lệ phạt hỏng: 0.5 → 0.125");
    }

    // FR-24: lưu mà không đổi gì thì không có gì để ghi nhật ký.
    @Test
    void savingSameValuesLogsNothing() throws Exception {
        putJson(URL, admin, json(rules())).andExpect(status().isOk());

        assertThat(jdbc.queryForObject("SELECT count(*) FROM audit_log", Integer.class)).isZero();
    }

    // FR-24, FSD mục 5: giá trị sai bị chỉ đúng trường, không làm tròn, không lỗi 500.
    @ParameterizedTest
    @CsvSource({
        "loanDays, 0",
        "loanDays, 366",
        "loanDays, 14.5",
        "loanDays, 99999999999999999999",
        "maxBooksStudent, 0",
        "maxBooksLecturer, 0",
        "maxBooksLecturer, 101",
        "finePerDay, -1",
        "finePerDay, 0.5",
        "finePerDay, 1000001",
        "damageFineRate, -0.1",
        "damageFineRate, 0.1234",
        "damageFineRate, 1000",
        "lostFineRate, 1e30",
        "holdDays, 0",
        "maxRenewals, -1",
        "maxRenewals, 1.5"
    })
    void invalidValueIsRejectedOnItsField(String field, String value) throws Exception {
        Map<String, Object> wanted = rules();
        wanted.put(field, value);

        putJson(URL, admin, json(wanted))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[0].field").value(field));

        getJson(URL, admin).andExpect(jsonPath("$.loanDays").value(14));
    }

    // FR-24: phải gửi đủ cả 8 quy định, thiếu cái nào báo cái đó.
    @ParameterizedTest
    @ValueSource(
            strings = {
                "loanDays",
                "maxBooksStudent",
                "maxBooksLecturer",
                "finePerDay",
                "damageFineRate",
                "lostFineRate",
                "holdDays",
                "maxRenewals"
            })
    void missingValueIsRejected(String field) throws Exception {
        Map<String, Object> wanted = rules();
        wanted.remove(field);

        putJson(URL, admin, json(wanted))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.length()").value(1))
                .andExpect(jsonPath("$.errors[0].field").value(field));
    }

    // FSD mục 5: phạt 0 đồng và không cho gia hạn là quy định hợp lệ.
    @Test
    void zeroFinesAndZeroRenewalsAreAllowed() throws Exception {
        Map<String, Object> wanted = rules();
        wanted.put("finePerDay", 0);
        wanted.put("damageFineRate", 0);
        wanted.put("lostFineRate", 0);
        wanted.put("maxRenewals", 0);

        putJson(URL, admin, json(wanted)).andExpect(status().isOk());
    }

    // FR-24, NFR-10: hai người lưu cùng lúc thì kết quả là trọn bộ của một người, và người lưu
    // sau ghi đúng giá trị của người lưu trước làm giá trị cũ.
    @Test
    void concurrentSavesDoNotMix() throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CyclicBarrier together = new CyclicBarrier(2);
        List<Callable<Integer>> saves = new ArrayList<>();
        for (int days : new int[] {20, 30}) {
            Map<String, Object> wanted = rules();
            wanted.put("loanDays", days);
            wanted.put("holdDays", days);
            saves.add(
                    () -> {
                        together.await();
                        return putJson(URL, admin, json(wanted))
                                .andReturn()
                                .getResponse()
                                .getStatus();
                    });
        }
        try {
            for (Future<Integer> result : pool.invokeAll(saves)) {
                assertThat(result.get()).isEqualTo(200);
            }
        } finally {
            pool.shutdown();
        }

        Map<String, Object> saved = jdbc.queryForMap("SELECT loan_days, hold_days FROM loan_rules");
        assertThat(saved.get("loan_days")).isEqualTo(saved.get("hold_days"));
        int last = (int) saved.get("loan_days");
        int first = last == 20 ? 30 : 20;
        assertThat(jdbc.queryForList("SELECT detail FROM audit_log ORDER BY id", String.class))
                .containsExactly(
                        "Số ngày mượn: 14 → " + first + "; Số ngày giữ sách: 3 → " + first,
                        "Số ngày mượn: "
                                + first
                                + " → "
                                + last
                                + "; Số ngày giữ sách: "
                                + first
                                + " → "
                                + last);
    }

    private static Map<String, Object> rules() {
        Map<String, Object> rules = new LinkedHashMap<>();
        rules.put("loanDays", 14);
        rules.put("maxBooksStudent", 5);
        rules.put("maxBooksLecturer", 10);
        rules.put("finePerDay", 5000);
        rules.put("damageFineRate", 0.5);
        rules.put("lostFineRate", 1);
        rules.put("holdDays", 3);
        rules.put("maxRenewals", 1);
        return rules;
    }

    // Giá trị ghi nguyên văn, để test gửi được số sai dạng.
    private static String json(Map<String, Object> rules) {
        return rules.entrySet().stream()
                .map(entry -> "\"" + entry.getKey() + "\":" + entry.getValue())
                .collect(Collectors.joining(",", "{", "}"));
    }
}
