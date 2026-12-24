package vn.library.audit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.endsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.ResultActions;
import vn.library.RealTokenTest;

// FR-10: người có AUDIT_VIEW xem và lọc nhật ký.
class AuditLogApiTest extends RealTokenTest {

    @Autowired private JdbcTemplate jdbc;

    private final String admin = sign(claims("ADMIN").claim("preferred_username", "admin01"));

    @BeforeEach
    @AfterEach
    void clearLog() {
        jdbc.update("DELETE FROM audit_log");
    }

    // TC-10-01: lọc theo người làm (chứa, không phân biệt hoa thường) và hành động.
    @Test
    void filtersByUsernameAndAction() throws Exception {
        insert("2026-12-23T01:00:00Z", "Admin01", "CREATE", "ROLE", "TMP_A");
        insert("2026-12-23T02:00:00Z", "thuthu01", "PAY_FINE", "FINE", "7");
        insert("2026-12-23T03:00:00Z", "admin02", "DELETE", "ROLE", "TMP_B");

        list("?username=ADMIN")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalItems").value(2))
                .andExpect(jsonPath("$.items[*].entityId").value(contains("TMP_B", "TMP_A")));
        list("?username=admin&action=CREATE")
                .andExpect(jsonPath("$.totalItems").value(1))
                .andExpect(jsonPath("$.items[0].username").value("Admin01"));
        // % người dùng gõ là ký tự thường, không phải "khớp tất cả".
        list("?username=%25").andExpect(jsonPath("$.totalItems").value(0));
        list("?action=CHEAT").andExpect(status().isBadRequest());
    }

    // TC-10-02: from và to tính cả hai đầu, theo giờ Việt Nam chứ không phải UTC.
    @Test
    void dateRangeIncludesBothEndsInVietnamTime() throws Exception {
        // 23:59:59 ngày 22 và 00:00:00 ngày 24 theo giờ Việt Nam là hai dòng ngoài khoảng.
        insert("2026-12-22T16:59:59Z", "u", "LOGIN", "USER", "ngoài-trước");
        insert("2026-12-22T17:00:00Z", "u", "LOGIN", "USER", "đầu-ngày-23");
        insert("2026-12-23T16:59:59.999Z", "u", "LOGIN", "USER", "cuối-ngày-23");
        insert("2026-12-23T17:00:00Z", "u", "LOGIN", "USER", "ngoài-sau");

        list("?from=2026-12-23&to=2026-12-23")
                .andExpect(jsonPath("$.totalItems").value(2))
                .andExpect(
                        jsonPath("$.items[*].entityId")
                                .value(contains("cuối-ngày-23", "đầu-ngày-23")));
        list("?from=2026-12-23").andExpect(jsonPath("$.totalItems").value(3));
        list("?to=2026-12-23").andExpect(jsonPath("$.totalItems").value(3));
    }

    @Test
    void fromAfterToIsRejected() throws Exception {
        list("?from=2026-12-24&to=2026-12-23")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[0].field").value("from"));
        list("?from=24-12-2026").andExpect(status().isBadRequest());
    }

    // Mới nhất trước; dòng cùng thời điểm có thứ tự ổn định nên không nhảy giữa các trang.
    @Test
    void newestFirstWithAStableOrderAcrossPages() throws Exception {
        for (int i = 1; i <= 5; i++) {
            insert("2026-12-23T01:00:00Z", "u", "LOGIN", "USER", "cung-luc-" + i);
        }
        insert("2026-12-23T02:00:00Z", "u", "LOGIN", "USER", "moi-nhat");

        list("?size=4&page=0")
                .andExpect(jsonPath("$.totalItems").value(6))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(
                        jsonPath("$.items[*].entityId")
                                .value(
                                        contains(
                                                "moi-nhat",
                                                "cung-luc-5",
                                                "cung-luc-4",
                                                "cung-luc-3")));
        list("?size=4&page=1")
                .andExpect(
                        jsonPath("$.items[*].entityId")
                                .value(contains("cung-luc-2", "cung-luc-1")));
    }

    @Test
    void entryHasEveryFieldAndATimeWithAZone() throws Exception {
        insert("2026-12-23T01:00:00Z", "admin01", "CREATE", "ROLE", "TMP_A");

        list("").andExpect(jsonPath("$.items[0].id").isNumber())
                .andExpect(jsonPath("$.items[0].occurredAt").value("2026-12-23T08:00:00+07:00"))
                .andExpect(jsonPath("$.items[0].username").value("admin01"))
                .andExpect(jsonPath("$.items[0].action").value("CREATE"))
                .andExpect(jsonPath("$.items[0].entityType").value("ROLE"))
                .andExpect(jsonPath("$.items[0].entityId").value("TMP_A"))
                .andExpect(jsonPath("$.items[0].detail").value("chi tiết"))
                .andExpect(jsonPath("$.items[0].ipAddress").value("10.0.0.1"))
                .andExpect(jsonPath("$.items[0].occurredAt").value(endsWith("+07:00")));
    }

    // Nhật ký không có username (đăng nhập sai không rõ người) vẫn xem được.
    @Test
    void entriesWithoutAUsernameAreListed() throws Exception {
        jdbc.update("INSERT INTO audit_log (action) VALUES ('LOGIN_ERROR')");

        list("").andExpect(jsonPath("$.items[0].username").value((Object) null));
        list("?username=a").andExpect(jsonPath("$.totalItems").value(0));
    }

    // TC-10-05: không sửa, xóa được nhật ký qua ứng dụng; chỉ có đường xem.
    @Test
    void logCannotBeChangedThroughTheApplication() throws Exception {
        long id = insert("2026-12-23T01:00:00Z", "admin01", "CREATE", "ROLE", "TMP_A");

        mockMvc.perform(withToken(delete("/api/audit-logs/{id}", id), admin))
                .andExpect(status().is4xxClientError());
        mockMvc.perform(withToken(put("/api/audit-logs/{id}", id), admin))
                .andExpect(status().is4xxClientError());
        mockMvc.perform(withToken(post("/api/audit-logs"), admin))
                .andExpect(status().isMethodNotAllowed());
        mockMvc.perform(withToken(delete("/api/audit-logs"), admin))
                .andExpect(status().isMethodNotAllowed());

        assertThat(jdbc.queryForObject("SELECT count(*) FROM audit_log", Integer.class))
                .isEqualTo(1);
    }

    // NFR-04: xem nhật ký theo mã quyền AUDIT_VIEW; thủ thư không có.
    @Test
    void librarianCannotViewTheLog() throws Exception {
        mockMvc.perform(withToken(get("/api/audit-logs"), sign(claims("LIBRARIAN"))))
                .andExpect(status().isForbidden());
    }

    // Mỗi hành động của FR-10 phải ghi được vào bảng; enum và ràng buộc CHECK không được lệch nhau.
    @Test
    void everyAuditActionCanBeStored() {
        for (AuditAction action : AuditAction.values()) {
            jdbc.update("INSERT INTO audit_log (action) VALUES (?)", action.name());
        }

        assertThat(jdbc.queryForObject("SELECT count(*) FROM audit_log", Integer.class))
                .isEqualTo(AuditAction.values().length)
                .isEqualTo(14);
    }

    private ResultActions list(String query) throws Exception {
        return mockMvc.perform(withToken(get("/api/audit-logs" + query), admin));
    }

    private long insert(
            String at, String username, String action, String entityType, String entityId) {
        return jdbc.queryForObject(
                "INSERT INTO audit_log (username, action, entity_type, entity_id, detail, ip_address,"
                        + " occurred_at) VALUES (?, ?, ?, ?, 'chi tiết', '10.0.0.1', ?::timestamptz)"
                        + " RETURNING id",
                Long.class,
                username,
                action,
                entityType,
                entityId,
                Instant.parse(at).toString());
    }
}
