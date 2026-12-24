package vn.library.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.Connection;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import javax.sql.DataSource;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.ResultActions;

// FR-08, FR-09: chống chiếm tài khoản quyền cao, đồng thời, tìm nhiều từ, hết giờ chờ Keycloak.
class UserHardeningTest extends UserApiTestSupport {

    private static final String UPDATE_BODY =
            "{\"email\":\"moi@example.com\",\"firstName\":\"Bình\",\"lastName\":\"Trần\"}";

    @Autowired private DataSource dataSource;

    private String adminTargetId;
    private String readerId;

    @BeforeEach
    void seedUsers() {
        KEYCLOAK.addUser("admin01", "admin01@example.com", "Chi", "Lê", true, "ADMIN");
        adminTargetId =
                KEYCLOAK.addUser("admin02", "admin02@example.com", "Hà", "Đỗ", true, "ADMIN");
        readerId =
                KEYCLOAK.addUser(
                        "docgia01", "docgia01@example.com", "An", "Nguyễn", true, "READER");
        KEYCLOAK.clearWrites();
    }

    // ---- Mở rộng CH-08: sửa, khóa, đặt lại mật khẩu người có quyền cao hơn ----

    @Test
    void userManagerCannotTakeOverAHigherPrivilegedAccount() throws Exception {
        role("TMP_USERMGR", "USER_MANAGE");
        String manager = tokenOf(UUID.randomUUID().toString(), "quanly01", "TMP_USERMGR");

        updateUser(manager, adminTargetId, UPDATE_BODY).andExpect(forbidden());
        send(put("/api/users/{id}/enabled", adminTargetId), manager, "{\"enabled\":false}")
                .andExpect(forbidden());
        send(post("/api/users/{id}/reset-password", adminTargetId), manager, null)
                .andExpect(forbidden());

        assertThat(KEYCLOAK.writes()).isEmpty();
        assertThat(KEYCLOAK.user(adminTargetId).get("email")).isEqualTo("admin02@example.com");
        assertThat(KEYCLOAK.passwordEmailsSentTo()).isEmpty();
        assertThat(auditEntries()).isEmpty();
    }

    @Test
    void userManagerWithEveryPermissionOfTheTargetMayActOnThem() throws Exception {
        List<String> readerCodes =
                jdbc.queryForList(
                        "SELECT permission_code FROM role_permission WHERE role_name = 'READER'",
                        String.class);
        List<String> codes = new java.util.ArrayList<>(readerCodes);
        codes.add("USER_MANAGE");
        role("TMP_USERMGR", codes.toArray(String[]::new));
        String managerId =
                KEYCLOAK.addUser("quanly01", "ql@example.com", "Mai", "Lý", true, "TMP_USERMGR");
        String manager = tokenOf(managerId, "quanly01", "TMP_USERMGR");

        updateUser(manager, readerId, UPDATE_BODY).andExpect(status().isOk());
        send(post("/api/users/{id}/reset-password", readerId), manager, null)
                .andExpect(status().isNoContent());
        // Tự sửa hồ sơ của mình luôn được.
        updateUser(manager, managerId, UPDATE_BODY.replace("moi@", "quanly@"))
                .andExpect(status().isOk());
    }

    @Test
    void userManagerWithoutTheTargetsPermissionsCannotEvenEditAReader() throws Exception {
        role("TMP_USERMGR", "USER_MANAGE");
        String manager = tokenOf(UUID.randomUUID().toString(), "quanly01", "TMP_USERMGR");

        updateUser(manager, readerId, UPDATE_BODY).andExpect(forbidden());
    }

    // ---- Đồng thời ----

    // Khóa được lấy trước khi đọc Keycloak: khi có người khác đang giữ khóa người dùng, yêu cầu
    // phải chờ và chưa đụng tới Keycloak.
    @Test
    void writesWaitForTheUsersLockBeforeTouchingKeycloak() throws Exception {
        try (Connection holder = dataSource.getConnection()) {
            holder.setAutoCommit(false);
            try (var statement =
                    holder.prepareStatement("SELECT pg_advisory_xact_lock(hashtext(?))")) {
                statement.setString(1, "user:" + readerId);
                statement.execute();
            }
            CompletableFuture<Integer> request =
                    CompletableFuture.supplyAsync(
                            () -> run(() -> updateUser(admin, readerId, UPDATE_BODY)));
            Thread.sleep(700);

            assertThat(request).isNotDone();
            assertThat(KEYCLOAK.writes()).isEmpty();
            holder.commit();

            assertThat(request.get(10, TimeUnit.SECONDS)).isEqualTo(200);
        }
        assertThat(KEYCLOAK.user(readerId).get("email")).isEqualTo("moi@example.com");
    }

    @Test
    void concurrentRoleChangesEndWithExactlyOneOfThem() throws Exception {
        role("TMP_LIGHT", "USER_MANAGE");
        KEYCLOAK.delay(100);

        CompletableFuture<Integer> first =
                CompletableFuture.supplyAsync(
                        () -> run(() -> setRoles(admin, readerId, "LIBRARIAN")));
        CompletableFuture<Integer> second =
                CompletableFuture.supplyAsync(
                        () -> run(() -> setRoles(admin, readerId, "TMP_LIGHT")));
        assertThat(first.get(20, TimeUnit.SECONDS)).isEqualTo(200);
        assertThat(second.get(20, TimeUnit.SECONDS)).isEqualTo(200);

        java.util.Set<String> roles = KEYCLOAK.directRolesOf(readerId);
        assertThat(
                        roles.equals(java.util.Set.of("LIBRARIAN"))
                                || roles.equals(java.util.Set.of("TMP_LIGHT")))
                .as("vai trò cuối cùng là %s", roles)
                .isTrue();
    }

    @Test
    void editingWhileLockingDoesNotReopenTheAccount() throws Exception {
        KEYCLOAK.delay(100);

        CompletableFuture<Integer> edit =
                CompletableFuture.supplyAsync(
                        () -> run(() -> updateUser(admin, readerId, UPDATE_BODY)));
        CompletableFuture<Integer> lock =
                CompletableFuture.supplyAsync(
                        () ->
                                run(
                                        () ->
                                                send(
                                                        put("/api/users/{id}/enabled", readerId),
                                                        admin,
                                                        "{\"enabled\":false}")));
        assertThat(edit.get(20, TimeUnit.SECONDS)).isEqualTo(200);
        assertThat(lock.get(20, TimeUnit.SECONDS)).isEqualTo(200);

        assertThat(KEYCLOAK.user(readerId).get("enabled")).isEqualTo(false);
        assertThat(KEYCLOAK.user(readerId).get("email")).isEqualTo("moi@example.com");
    }

    // ---- Tìm nhiều từ ----

    @Test
    void multiWordSearchMatchesWordsInOneFieldOrAcrossFields() throws Exception {
        KEYCLOAK.addUser("minhanh", "minhanh@example.com", "Minh Anh", "Phạm", true, "READER");
        KEYCLOAK.addUser("minhtuan", "minhtuan@example.com", "Minh Tuấn", "Vũ", true, "READER");

        for (String role : new String[] {"", "READER"}) {
            search("Minh Anh", role)
                    .andDo(
                            org.springframework.test.web.servlet.result.MockMvcResultHandlers
                                    .print())
                    .andExpect(jsonPath("$.items[*].username").value(contains("minhanh")));
            search("An Nguyễn", role)
                    .andExpect(jsonPath("$.items[*].username").value(contains("docgia01")));
        }
    }

    // ---- Đặt lại mật khẩu của tài khoản bị khóa ----

    @Test
    void resettingTheOfALockedAccountSaysItIsLocked() throws Exception {
        String lockedId =
                KEYCLOAK.addUser("bikhoa", "bikhoa@example.com", "Dũng", "Võ", false, "READER");

        send(post("/api/users/{id}/reset-password", lockedId), admin, null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("USER_DISABLED"))
                .andExpect(
                        jsonPath("$.message")
                                .value(
                                        "Tài khoản đang bị khóa, hãy mở khóa trước khi đặt lại mật khẩu"));

        assertThat(KEYCLOAK.passwordEmailsSentTo()).isEmpty();
        assertThat(auditEntries()).isEmpty();
    }

    // ---- Keycloak làm xong rồi mới trả lỗi (hết giờ): 502 phải nghĩa là không có gì đổi ----

    @Test
    void creationThatKeycloakCompletedBeforeFailingIsRemoved() throws Exception {
        KEYCLOAK.failAfterApplying("POST", "/users");

        createUser(admin, newUserJson("hetgio1", "hetgio1@example.com", "Mat-khau-1234", "READER"))
                .andExpect(status().isBadGateway());

        assertThat(KEYCLOAK.userNamed("hetgio1")).isNull();
        assertThat(auditEntries()).isEmpty();
    }

    @Test
    void failedCreationNeverRemovesAnAccountThatAlreadyExisted() throws Exception {
        KEYCLOAK.failAfterApplying("POST", "/users");

        createUser(admin, newUserJson("docgia01", "khac@example.com", "Mat-khau-1234", "READER"))
                .andExpect(status().isConflict());

        assertThat(KEYCLOAK.user(readerId)).isNotNull();
        assertThat(KEYCLOAK.writes()).isEmpty();
    }

    @Test
    void editThatKeycloakCompletedBeforeFailingIsRestored() throws Exception {
        KEYCLOAK.failAfterApplying("PUT", "/users/" + readerId);

        updateUser(admin, readerId, UPDATE_BODY).andExpect(status().isBadGateway());

        assertThat(KEYCLOAK.user(readerId).get("email")).isEqualTo("docgia01@example.com");
        assertThat(KEYCLOAK.user(readerId).get("firstName")).isEqualTo("An");
        assertThat(auditEntries()).isEmpty();
    }

    @Test
    void lockThatKeycloakCompletedBeforeFailingIsReopened() throws Exception {
        KEYCLOAK.failAfterApplying("PUT", "/users/" + readerId);

        send(put("/api/users/{id}/enabled", readerId), admin, "{\"enabled\":false}")
                .andExpect(status().isBadGateway());

        assertThat(KEYCLOAK.user(readerId).get("enabled")).isEqualTo(true);
        assertThat(KEYCLOAK.loggedOutUsers()).isEmpty();
        assertThat(auditEntries()).isEmpty();
    }

    // ---- tiện ích ----

    private ResultActions search(String q, String role) throws Exception {
        var request =
                org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get(
                                "/api/users")
                        .param("q", q);
        if (!role.isEmpty()) {
            request.param("role", role);
        }
        return send(request, admin, null);
    }

    private ResultActions setRoles(String token, String id, String... roles) throws Exception {
        return send(
                put("/api/users/{id}/roles", id),
                token,
                "{\"roles\":[\"" + String.join("\",\"", roles) + "\"]}");
    }

    private static org.springframework.test.web.servlet.ResultMatcher forbidden() {
        return result -> {
            status().isForbidden().match(result);
            jsonPath("$.code").value("FORBIDDEN").match(result);
        };
    }

    private int run(Request request) {
        try {
            return request.send().andReturn().getResponse().getStatus();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private interface Request {
        ResultActions send() throws Exception;
    }
}
