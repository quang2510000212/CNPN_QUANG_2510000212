package vn.library.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.Connection;
import java.sql.Statement;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

// FR-07: ma trận vai trò × quyền.
class RolePermissionApiTest extends RoleApiTestSupport {

    @Autowired private DataSource dataSource;

    @Test
    void listsAllPermissionsWithModule() throws Exception {
        send(get("/api/permissions"), admin, null)
                .andExpect(jsonPath("$", hasSize(15)))
                .andExpect(jsonPath("$[0].code").isNotEmpty())
                .andExpect(jsonPath("$[0].name").isNotEmpty())
                .andExpect(jsonPath("$[0].module").isNotEmpty());
    }

    // FR-07: cột của ma trận phải có cả vai trò chưa được cấp gì.
    @Test
    void matrixIncludesRolesWithoutPermission() throws Exception {
        KEYCLOAK.add("TMP_EMPTY", null);

        send(get("/api/role-permissions"), admin, null)
                .andExpect(
                        jsonPath("$[*].roleName")
                                .value(contains("ADMIN", "LIBRARIAN", "READER", "TMP_EMPTY")))
                .andExpect(jsonPath("$[3].permissionCodes", hasSize(0)));
    }

    // TC-07-03: đổi quyền có hiệu lực ở lần gọi kế tiếp với cùng token.
    @Test
    void savedPermissionsApplyToTheNextCallWithTheSameToken() throws Exception {
        existingRole("TMP_A");
        String member = sign(claims("TMP_A"));
        listRoles(member).andExpect(status().isForbidden());

        savePermissions(admin, "TMP_A", "USER_MANAGE", "BOOK_VIEW", "USER_MANAGE")
                .andExpect(status().isOk())
                .andExpect(
                        jsonPath("$.permissionCodes").value(contains("BOOK_VIEW", "USER_MANAGE")));
        listRoles(member).andExpect(status().isOk());

        savePermissions(admin, "TMP_A", "BOOK_VIEW").andExpect(status().isOk());
        listRoles(member).andExpect(status().isForbidden());
    }

    // TC-07-06, FR-10: nhật ký ghi quyền thêm, bớt; lưu không đổi gì thì không ghi.
    @Test
    void auditRecordsAddedAndRemovedPermissions() throws Exception {
        existingRole("TMP_A", "BOOK_VIEW", "LOAN_CREATE");

        savePermissions(admin, "TMP_A", "LOAN_CREATE", "LOAN_RETURN");
        savePermissions(admin, "TMP_A", "LOAN_CREATE", "LOAN_RETURN");

        assertThat(auditEntries())
                .singleElement()
                .satisfies(
                        entry ->
                                assertThat(entry)
                                        .containsEntry("action", "PERMISSION_CHANGE")
                                        .containsEntry("entity_id", "TMP_A")
                                        .containsEntry("username", "admin01")
                                        .containsEntry(
                                                "detail", "Thêm: LOAN_RETURN; Bớt: BOOK_VIEW"));
    }

    // TC-07-04: mất ROLE_MANAGE ở ADMIN thì không còn ai sửa lại được ma trận.
    @Test
    void adminKeepsRoleManage() throws Exception {
        savePermissions(admin, "ADMIN", "BOOK_VIEW")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("ADMIN_ROLE_MANAGE_REQUIRED"));

        assertThat(permissionsInDatabase("ADMIN")).hasSize(15);
    }

    // TC-07-05: mã quyền lạ bị từ chối, không lưu phần còn lại.
    @Test
    void unknownPermissionCodeIsRejected() throws Exception {
        existingRole("TMP_A", "BOOK_VIEW");

        savePermissions(admin, "TMP_A", "LOAN_CREATE", "NOPE")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[0].field").value("permissionCodes"));

        assertThat(permissionsInDatabase("TMP_A")).containsExactly("BOOK_VIEW");
    }

    @Test
    void missingRoleIsNotFound() throws Exception {
        savePermissions(admin, "TMP_MISSING", "BOOK_VIEW").andExpect(status().isNotFound());

        assertThat(permissionsInDatabase("TMP_MISSING")).isEmpty();
    }

    // FR-07: lỗi giữa chừng không được để lại ma trận nửa cũ nửa mới.
    @Test
    void failedSaveLeavesTheMatrixUnchanged() throws Exception {
        existingRole("TMP_A", "BOOK_VIEW");
        jdbc.execute(
                "CREATE FUNCTION tmp_fail() RETURNS trigger LANGUAGE plpgsql"
                        + " AS $$ BEGIN RAISE EXCEPTION 'hỏng'; END $$");
        jdbc.execute(
                "CREATE TRIGGER tmp_fail BEFORE INSERT ON audit_log"
                        + " FOR EACH ROW EXECUTE FUNCTION tmp_fail()");
        try {
            savePermissions(admin, "TMP_A", "LOAN_CREATE")
                    .andExpect(status().isInternalServerError());
        } finally {
            jdbc.execute("DROP TRIGGER tmp_fail ON audit_log");
            jdbc.execute("DROP FUNCTION tmp_fail()");
        }

        assertThat(permissionsInDatabase("TMP_A")).containsExactly("BOOK_VIEW");
    }

    // FR-07: hai quản trị viên lưu cùng lúc thì kết quả là của một người, không phải trộn cả hai.
    @Test
    void concurrentSavesDoNotMix() throws Exception {
        existingRole("TMP_A", "BOOK_VIEW");
        ExecutorService threads = Executors.newFixedThreadPool(2);
        try (Connection lock = dataSource.getConnection();
                Statement statement = lock.createStatement()) {
            lock.setAutoCommit(false);
            // Chặn ghi, cho đọc: nếu thiếu khóa vai trò, cả hai cùng đọc trạng thái cũ.
            statement.execute("LOCK TABLE role_permission IN EXCLUSIVE MODE");
            List<CompletableFuture<Void>> saves =
                    List.of("LOAN_CREATE", "LOAN_RETURN").stream()
                            .map(code -> CompletableFuture.runAsync(() -> save(code), threads))
                            .toList();
            Instant deadline = Instant.now().plusSeconds(10);
            while (jdbc.queryForObject("SELECT count(*) FROM pg_locks WHERE NOT granted", int.class)
                    < 2) {
                assertThat(Instant.now()).isBefore(deadline);
                Thread.sleep(20);
            }
            lock.commit();
            for (CompletableFuture<Void> save : saves) {
                save.get(10, TimeUnit.SECONDS);
            }
        } finally {
            threads.shutdownNow();
        }

        assertThat(permissionsInDatabase("TMP_A"))
                .isIn(List.of("LOAN_CREATE"), List.of("LOAN_RETURN"));
    }

    private void save(String code) {
        try {
            savePermissions(admin, "TMP_A", code).andExpect(status().isOk());
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
