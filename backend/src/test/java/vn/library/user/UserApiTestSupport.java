package vn.library.user;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import vn.library.RealTokenTest;
import vn.library.security.PermissionService;

/** Vai trò tạm trong test bắt đầu bằng TMP_ và được dọn sau mỗi test. */
abstract class UserApiTestSupport extends RealTokenTest {

    @Autowired protected JdbcTemplate jdbc;
    @Autowired protected PermissionService permissionCache;

    /** Id Keycloak của người gọi, để API biết "chính mình". */
    protected final String adminId = UUID.randomUUID().toString();

    protected final String admin =
            sign(claims("ADMIN").subject(adminId).claim("preferred_username", "admin01"));

    @BeforeEach
    @AfterEach
    void removeTemporaryData() {
        jdbc.update("DELETE FROM role_permission WHERE role_name LIKE 'TMP\\_%'");
        jdbc.update("DELETE FROM audit_log");
        permissionCache.evictAfterCommit();
    }

    /** Vai trò có sẵn ở cả Keycloak và ma trận. */
    protected void role(String name, String... permissionCodes) {
        KEYCLOAK.add(name, "Vai trò thử");
        for (String code : permissionCodes) {
            jdbc.update("INSERT INTO role_permission VALUES (?, ?)", name, code);
        }
        permissionCache.evictAfterCommit();
    }

    /** Token của người có đúng các vai trò này trong Keycloak và trong token. */
    protected String tokenOf(String userId, String username, String... roles) {
        return sign(claims(roles).subject(userId).claim("preferred_username", username));
    }

    protected List<Map<String, Object>> auditEntries() {
        return jdbc.queryForList(
                "SELECT username, action, entity_type, entity_id, detail FROM audit_log"
                        + " ORDER BY id");
    }

    protected ResultActions listUsers(String token, String query) throws Exception {
        return send(get("/api/users" + query), token, null);
    }

    protected ResultActions getUser(String token, String id) throws Exception {
        return send(get("/api/users/{id}", id), token, null);
    }

    protected ResultActions createUser(String token, String json) throws Exception {
        return send(post("/api/users"), token, json);
    }

    protected ResultActions updateUser(String token, String id, String json) throws Exception {
        return send(put("/api/users/{id}", id), token, json);
    }

    protected static String newUserJson(
            String username, String email, String password, String... roles) {
        return "{\"username\":\"%s\",\"email\":\"%s\",\"firstName\":\"An\",\"lastName\":\"Nguyễn\","
                        .formatted(username, email)
                + "\"temporaryPassword\":\"%s\",\"roles\":[%s]}"
                        .formatted(
                                password,
                                roles.length == 0 ? "" : "\"" + String.join("\",\"", roles) + "\"");
    }

    protected ResultActions send(MockHttpServletRequestBuilder request, String token, String body)
            throws Exception {
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        return mockMvc.perform(withToken(request, token));
    }
}
