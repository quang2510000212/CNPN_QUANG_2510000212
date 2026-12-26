package vn.library.user;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import vn.library.RealTokenTest;
import vn.library.security.PermissionService;

/** Vai trò tạm trong test đều bắt đầu bằng TMP_ và được dọn sau mỗi test. */
abstract class RoleApiTestSupport extends RealTokenTest {

    @Autowired protected JdbcTemplate jdbc;
    @Autowired protected PermissionService permissionCache;

    protected final String admin = sign(claims("ADMIN").claim("preferred_username", "admin01"));

    // Cũng dọn trước: test khác dùng chung CSDL có thể đã ghi nhật ký.
    @BeforeEach
    @AfterEach
    void removeTemporaryData() {
        jdbc.update("DELETE FROM role_permission WHERE role_name LIKE 'TMP\\_%'");
        jdbc.update("DELETE FROM audit_log");
        permissionCache.evictAfterCommit();
    }

    /** Vai trò đã có sẵn ở cả Keycloak và ma trận. */
    protected void existingRole(String name, String... permissionCodes) {
        KEYCLOAK.add(name, "Vai trò thử");
        for (String code : permissionCodes) {
            jdbc.update("INSERT INTO role_permission VALUES (?, ?)", name, code);
        }
        permissionCache.evictAfterCommit();
    }

    protected List<String> permissionsInDatabase(String role) {
        return jdbc.queryForList(
                "SELECT permission_code FROM role_permission WHERE role_name = ? ORDER BY 1",
                String.class,
                role);
    }

    protected List<Map<String, Object>> auditEntries() {
        return jdbc.queryForList(
                "SELECT username, action, entity_type, entity_id, detail, ip_address"
                        + " FROM audit_log ORDER BY id");
    }

    protected ResultActions listRoles(String token) throws Exception {
        return send(get("/api/roles"), token, null);
    }

    protected ResultActions createRole(String token, String name) throws Exception {
        return send(post("/api/roles"), token, "{\"name\":\"" + name + "\"}");
    }

    protected ResultActions updateRole(String token, String name, String description)
            throws Exception {
        return send(
                put("/api/roles/{name}", name), token, "{\"description\":\"" + description + "\"}");
    }

    protected ResultActions deleteRole(String token, String name) throws Exception {
        return send(delete("/api/roles/{name}", name), token, null);
    }

    protected ResultActions savePermissions(String token, String role, String... codes)
            throws Exception {
        String list = codes.length == 0 ? "" : "\"" + String.join("\",\"", codes) + "\"";
        return send(
                put("/api/roles/{name}/permissions", role),
                token,
                "{\"permissionCodes\":[" + list + "]}");
    }

    protected ResultActions send(MockHttpServletRequestBuilder request, String token, String body)
            throws Exception {
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        return mockMvc.perform(withToken(request, token));
    }
}
