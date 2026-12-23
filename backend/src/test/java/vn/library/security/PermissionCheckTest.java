package vn.library.security;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.ResultActions;
import vn.library.RealTokenTest;

/** API mẫu /test/protected đòi quyền LOAN_CREATE. */
class PermissionCheckTest extends RealTokenTest {

    private static final String CUSTOM_ROLE = "THU_KHO";

    @Autowired private JdbcTemplate jdbc;
    @Autowired private PermissionService permissions;

    @AfterEach
    void removeCustomRole() {
        jdbc.update("DELETE FROM role_permission WHERE role_name = ?", CUSTOM_ROLE);
        permissions.evictAfterCommit();
    }

    // FR-04: vai trò đổi thành mã quyền theo ma trận, không theo tên vai trò.
    @Test
    void permissionComesFromTheMatrix() throws Exception {
        call(sign(claims("LIBRARIAN"))).andExpect(status().isOk());
        call(sign(claims("READER"))).andExpect(status().isForbidden());
    }

    // FR-04, TC-04-05: nhiều vai trò thì hợp quyền, vai trò lạ không làm mất quyền.
    @Test
    void severalRolesCombineTheirPermissions() throws Exception {
        call(sign(claims("READER", "offline_access", "LIBRARIAN"))).andExpect(status().isOk());
    }

    // FR-04: token không có realm_access thì không có quyền, nhưng không phải lỗi hệ thống.
    @Test
    void tokenWithoutRealmAccessHasNoPermission() throws Exception {
        call(sign(claims().claim("realm_access", null))).andExpect(status().isForbidden());
        call(sign(claims().claim("realm_access", "LIBRARIAN"))).andExpect(status().isForbidden());
    }

    // FR-07, TC-04-03 và TC-04-04: cấp rồi thu quyền có hiệu lực ngay với cùng một token.
    @Test
    void matrixChangeAppliesToTheSameTokenOnTheNextCall() throws Exception {
        String token = sign(claims(CUSTOM_ROLE));
        call(token).andExpect(status().isForbidden());

        jdbc.update("INSERT INTO role_permission VALUES (?, 'LOAN_CREATE')", CUSTOM_ROLE);
        permissions.evictAfterCommit();
        call(token).andExpect(status().isOk());

        jdbc.update("DELETE FROM role_permission WHERE role_name = ?", CUSTOM_ROLE);
        permissions.evictAfterCommit();
        call(token).andExpect(status().isForbidden());
    }

    private ResultActions call(String token) throws Exception {
        return mockMvc.perform(withToken(get("/test/protected"), token));
    }
}
