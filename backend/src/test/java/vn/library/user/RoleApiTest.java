package vn.library.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.concurrent.CompletableFuture;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.test.web.servlet.ResultActions;

// FR-06: quản lý vai trò.
class RoleApiTest extends RoleApiTestSupport {

    // TC-06-01: người chỉ quản lý người dùng cần xem vai trò để gán, nhưng không được sửa.
    @Test
    void userManagerCanListButNotChangeRoles() throws Exception {
        existingRole("TMP_STAFF", "USER_MANAGE");
        String staff = sign(claims("TMP_STAFF"));

        listRoles(staff).andExpect(status().isOk());
        createRole(staff, "TMP_NEW").andExpect(status().isForbidden());
        updateRole(staff, "TMP_STAFF", "x").andExpect(status().isForbidden());
        deleteRole(staff, "TMP_STAFF").andExpect(status().isForbidden());
    }

    @Test
    void listShowsApplicationRolesOnlyAndMarksSystemRoles() throws Exception {
        KEYCLOAK.add("TMP_A", "Kho");

        listRoles(admin)
                .andExpect(
                        jsonPath("$[*].name")
                                .value(contains("ADMIN", "LIBRARIAN", "READER", "TMP_A")))
                .andExpect(jsonPath("$[*].system").value(contains(true, true, true, false)))
                .andExpect(jsonPath("$[3].description").value("Kho"));
    }

    @Test
    void createUpdateAndDeleteAreAudited() throws Exception {
        createRole(admin, "TMP_A")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("TMP_A"))
                .andExpect(jsonPath("$.system").value(false));
        updateRole(admin, "TMP_A", "Kho sách")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.description").value("Kho sách"));
        assertThat(KEYCLOAK.descriptionOf("TMP_A")).isEqualTo("Kho sách");
        deleteRole(admin, "TMP_A").andExpect(status().isNoContent());

        assertThat(KEYCLOAK.has("TMP_A")).isFalse();
        assertThat(auditEntries())
                .extracting(entry -> entry.get("action"))
                .containsExactly("CREATE", "UPDATE", "DELETE");
        assertThat(auditEntries())
                .allSatisfy(
                        entry ->
                                assertThat(entry)
                                        .containsEntry("username", "admin01")
                                        .containsEntry("entity_type", "ROLE")
                                        .containsEntry("entity_id", "TMP_A")
                                        .containsEntry("ip_address", "127.0.0.1"));
    }

    // TC-06-02: tên vai trò dùng làm khóa của ma trận nên phải đúng mẫu.
    @ParameterizedTest
    @ValueSource(strings = {"ab", "tmp_a", "1ABC", "TMP A", "TMP_AAAAAAAAAAAAAAAAAAAAAAAAAAAA"})
    void invalidNameIsRejected(String name) throws Exception {
        createRole(admin, name)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("name"));
        assertThat(KEYCLOAK.has(name)).isFalse();
    }

    // TC-06-02: trùng tên là 409 và không đụng tới quyền của vai trò đang có.
    @Test
    void duplicateNameIsAConflictAndKeepsPermissions() throws Exception {
        createRole(admin, "LIBRARIAN")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONFLICT"));

        assertThat(permissionsInDatabase("LIBRARIAN")).hasSize(9);
        assertThat(auditEntries()).isEmpty();
    }

    // TC-06-02: xóa vai trò hệ thống làm hỏng đăng ký và phân quyền cơ bản.
    @ParameterizedTest
    @ValueSource(strings = {"ADMIN", "LIBRARIAN", "READER"})
    void systemRolesCannotBeDeleted(String name) throws Exception {
        deleteRole(admin, name)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("SYSTEM_ROLE"));

        assertThat(KEYCLOAK.has(name)).isTrue();
        assertThat(permissionsInDatabase(name)).isNotEmpty();
    }

    @ParameterizedTest
    @ValueSource(strings = {"TMP_MISSING", "offline_access", "default-roles-library"})
    void missingAndKeycloakInternalRolesAreNotFound(String name) throws Exception {
        updateRole(admin, name, "x").andExpect(status().isNotFound());
        deleteRole(admin, name).andExpect(status().isNotFound());
        savePermissions(admin, name).andExpect(status().isNotFound());
    }

    // TC-06-03: vai trò mới không được thừa hưởng dòng quyền còn sót cùng tên.
    @Test
    void newRoleHasNoPermission() throws Exception {
        jdbc.update("INSERT INTO role_permission VALUES ('TMP_A', 'ROLE_MANAGE')");
        permissionCache.evictAfterCommit();

        createRole(admin, "TMP_A").andExpect(status().isCreated());

        assertThat(permissionsInDatabase("TMP_A")).isEmpty();
        listRoles(sign(claims("TMP_A"))).andExpect(status().isForbidden());
    }

    // TC-06-04: xóa rồi tạo lại cùng tên không được hồi sinh quyền cũ.
    @Test
    void recreatedRoleDoesNotGetOldPermissions() throws Exception {
        existingRole("TMP_A", "ROLE_MANAGE");
        String member = sign(claims("TMP_A"));
        listRoles(member).andExpect(status().isOk());

        deleteRole(admin, "TMP_A").andExpect(status().isNoContent());
        createRole(admin, "TMP_A").andExpect(status().isCreated());

        assertThat(permissionsInDatabase("TMP_A")).isEmpty();
        listRoles(member).andExpect(status().isForbidden());
    }

    // TC-06-05: Keycloak hỏng giữa chừng thì quyền đã xóa trong PostgreSQL phải được hoàn lại.
    @Test
    void failedDeleteInKeycloakKeepsPermissions() throws Exception {
        existingRole("TMP_A", "ROLE_MANAGE");
        KEYCLOAK.breakMethod("DELETE");

        expectUnavailable(deleteRole(admin, "TMP_A"));

        assertThat(permissionsInDatabase("TMP_A")).containsExactly("ROLE_MANAGE");
        assertThat(KEYCLOAK.has("TMP_A")).isTrue();
        assertThat(auditEntries()).isEmpty();
        listRoles(sign(claims("TMP_A"))).andExpect(status().isOk());
    }

    // TC-06-05: Keycloak treo cũng là 502, không để yêu cầu chờ mãi.
    @Test
    void unresponsiveKeycloakTimesOut() throws Exception {
        existingRole("TMP_A", "ROLE_MANAGE");
        KEYCLOAK.delay(3000);

        expectUnavailable(deleteRole(admin, "TMP_A"));

        assertThat(permissionsInDatabase("TMP_A")).containsExactly("ROLE_MANAGE");
    }

    @Test
    void failedCreateInKeycloakLeavesNothingBehind() throws Exception {
        KEYCLOAK.breakMethod("POST");

        expectUnavailable(createRole(admin, "TMP_A"));

        assertThat(auditEntries()).isEmpty();
    }

    // Token service account bị thu hồi (Keycloak khởi động lại) không được làm hỏng chức năng.
    @Test
    void revokedServiceTokenIsFetchedAgain() throws Exception {
        listRoles(admin).andExpect(status().isOk());
        KEYCLOAK.revokeTokens();

        listRoles(admin).andExpect(status().isOk());
    }

    // Sai realm hoặc địa chỉ Keycloak là lỗi hệ thống, không phải "không tìm thấy vai trò".
    @Test
    void missingTokenEndpointIsUnavailableNotRoleNotFound() throws Exception {
        KEYCLOAK.removeTokenEndpoint();

        expectUnavailable(listRoles(admin));
        expectUnavailable(savePermissions(admin, "READER"));
    }

    // Sửa và xóa cùng lúc: ai đến sau thấy vai trò đã mất, không được thành 500.
    @Test
    void updateWaitsForConcurrentDelete() throws Exception {
        existingRole("TMP_A");
        KEYCLOAK.delay(300);

        CompletableFuture<Integer> deleted = CompletableFuture.supplyAsync(() -> statusOf(true));
        CompletableFuture<Integer> updated = CompletableFuture.supplyAsync(() -> statusOf(false));

        assertThat(deleted.get()).isEqualTo(204);
        assertThat(updated.get()).isIn(200, 404);
    }

    private int statusOf(boolean delete) {
        try {
            return (delete ? deleteRole(admin, "TMP_A") : updateRole(admin, "TMP_A", "moi"))
                    .andReturn()
                    .getResponse()
                    .getStatus();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private static void expectUnavailable(ResultActions result) throws Exception {
        result.andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.code").value("KEYCLOAK_UNAVAILABLE"));
    }

    // FR-10: nhật ký phải ghi địa chỉ người dùng, không phải địa chỉ nginx, và không giả được.
    @ParameterizedTest
    @ValueSource(strings = {"203.0.113.7", "1.2.3.4, 203.0.113.7"})
    void auditUsesTheAddressAddedByTheInternalProxy(String forwarded) throws Exception {
        send(
                        post("/api/roles")
                                .header("X-Forwarded-For", forwarded)
                                .with(
                                        request -> {
                                            request.setRemoteAddr("172.18.0.5");
                                            return request;
                                        }),
                        admin,
                        "{\"name\":\"TMP_A\"}")
                .andExpect(status().isCreated());

        assertThat(auditEntries())
                .singleElement()
                .extracting(entry -> entry.get("ip_address"))
                .isEqualTo("203.0.113.7");
    }

    @Test
    void forwardedHeaderFromOutsideIsIgnored() throws Exception {
        send(
                        post("/api/roles")
                                .header("X-Forwarded-For", "10.0.0.1")
                                .with(
                                        request -> {
                                            request.setRemoteAddr("203.0.113.9");
                                            return request;
                                        }),
                        admin,
                        "{\"name\":\"TMP_A\"}")
                .andExpect(status().isCreated());

        assertThat(auditEntries())
                .extracting(entry -> (Object) entry.get("ip_address"))
                .containsExactly("203.0.113.9");
    }
}
