package vn.library.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

// FR-08, TC-08-02: quản trị tạo và sửa người dùng.
class UserCreateTest extends UserApiTestSupport {

    // Mật khẩu tạm phải đổi ở lần đăng nhập đầu, email chưa xác minh, chỉ có đúng vai trò được
    // chọn.
    @Test
    void newUserMustChangeTheTemporaryPasswordAndHasOnlyTheChosenRoles() throws Exception {
        createUser(
                        admin,
                        newUserJson(
                                "Thuthu02", "thuthu02@example.com", "Tam-matkhau-1", "LIBRARIAN"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.username").value("thuthu02"))
                .andExpect(jsonPath("$.email").value("thuthu02@example.com"))
                .andExpect(jsonPath("$.firstName").value("An"))
                .andExpect(jsonPath("$.lastName").value("Nguyễn"))
                .andExpect(jsonPath("$.enabled").value(true))
                .andExpect(jsonPath("$.roles").value(contains("LIBRARIAN")))
                .andExpect(jsonPath("$.createdAt").exists());

        Map<String, Object> sent = KEYCLOAK.createUserRequests().get(0);
        Map<?, ?> credential = (Map<?, ?>) ((List<?>) sent.get("credentials")).get(0);
        assertThat(credential.get("temporary")).isEqualTo(true);
        assertThat(sent.get("requiredActions")).isEqualTo(List.of("UPDATE_PASSWORD"));
        Map<String, Object> created = KEYCLOAK.userNamed("thuthu02");
        assertThat(created.get("emailVerified")).isEqualTo(false);
        // default-roles-library mang theo READER; thủ thư mới tạo không được có READER.
        assertThat(KEYCLOAK.directRolesOf((String) created.get("id"))).containsExactly("LIBRARIAN");
    }

    // Nhật ký ghi người tạo và vai trò, tuyệt đối không ghi mật khẩu.
    @Test
    void creationIsLoggedWithoutThePassword() throws Exception {
        createUser(admin, newUserJson("nhatky1", "nhatky1@example.com", "Bi-mat-khau-9", "READER"))
                .andExpect(status().isCreated());

        assertThat(auditEntries())
                .singleElement()
                .satisfies(
                        entry -> {
                            assertThat(entry)
                                    .containsEntry("username", "admin01")
                                    .containsEntry("action", "CREATE")
                                    .containsEntry("entity_type", "USER")
                                    .containsEntry("entity_id", "nhatky1");
                            assertThat(entry.get("detail").toString())
                                    .contains("READER")
                                    .doesNotContain("Bi-mat-khau-9");
                        });
    }

    // Trùng tên đăng nhập (kể cả khác hoa thường) hoặc email: 409 chỉ đúng trường.
    @Test
    void duplicateUsernameAndEmailAreConflictsOnTheRightField() throws Exception {
        KEYCLOAK.addUser("docgia01", "docgia01@example.com", "An", "Nguyễn", true, "READER");

        createUser(admin, newUserJson("DOCGIA01", "khac@example.com", "Mat-khau-1234", "READER"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONFLICT"))
                .andExpect(jsonPath("$.errors.length()").value(1))
                .andExpect(jsonPath("$.errors[0].field").value("username"))
                .andExpect(jsonPath("$.errors[0].message").value("Tên đăng nhập đã được sử dụng"));
        createUser(
                        admin,
                        newUserJson("nguoimoi", "DocGia01@Example.com", "Mat-khau-1234", "READER"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errors[0].field").value("email"))
                .andExpect(jsonPath("$.errors[0].message").value("Email đã được sử dụng"));
        assertThat(auditEntries()).isEmpty();
    }

    // Mật khẩu không đạt chính sách của Keycloak: 400 ở temporaryPassword, không để lại tài khoản.
    @Test
    void passwordRejectedByKeycloakPolicyIsAFieldError() throws Exception {
        createUser(admin, newUserJson("trungten1", "trungten1@example.com", "trungten1", "READER"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[0].field").value("temporaryPassword"));

        assertThat(KEYCLOAK.userNamed("trungten1")).isNull();
        assertThat(auditEntries()).isEmpty();
    }

    @Test
    void invalidInputIsRejectedBeforeAnyKeycloakCall() throws Exception {
        createUser(admin, newUserJson("ab", "ngan@example.com", "Mat-khau-1234", "READER"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("username"));
        createUser(admin, newUserJson("matkhaungan", "ngan@example.com", "1234567", "READER"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("temporaryPassword"));
        createUser(admin, newUserJson("khongvaitro", "khong@example.com", "Mat-khau-1234"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("roles"));
        createUser(admin, newUserJson("saiemail", "khong-phai-email", "Mat-khau-1234", "READER"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("email"));
        // Tên bắt đầu bằng service-account- bị ẩn khỏi danh sách nên không được tạo.
        createUser(
                        admin,
                        newUserJson(
                                "service-account-x", "sa@example.com", "Mat-khau-1234", "READER"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("username"));

        assertThat(KEYCLOAK.createUserRequests()).isEmpty();
    }

    // Vai trò không tồn tại hoặc nội bộ của Keycloak: 400, và chưa ghi gì vào Keycloak.
    @Test
    void unknownAndInternalRolesAreRejectedWithoutWriting() throws Exception {
        createUser(admin, newUserJson("vaitro1", "vaitro1@example.com", "Mat-khau-1234", "NOPE"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("roles"));
        createUser(
                        admin,
                        newUserJson(
                                "vaitro2",
                                "vaitro2@example.com",
                                "Mat-khau-1234",
                                "offline_access",
                                "READER"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("roles"));

        assertThat(KEYCLOAK.writes()).isEmpty();
        assertThat(auditEntries()).isEmpty();
    }

    // Không để lại tài khoản dở dang: gán vai trò lỗi giữa chừng thì xóa tài khoản vừa tạo, trả
    // 502.
    @Test
    void failureWhileAssigningRolesRemovesTheNewAccount() throws Exception {
        KEYCLOAK.failOn("POST", "/role-mappings/realm");

        createUser(
                        admin,
                        newUserJson("dodang1", "dodang1@example.com", "Mat-khau-1234", "LIBRARIAN"))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.code").value("KEYCLOAK_UNAVAILABLE"));

        assertThat(KEYCLOAK.userNamed("dodang1")).isNull();
        // Nhật ký đã ghi trước đó phải bị hủy cùng giao dịch.
        assertThat(auditEntries()).isEmpty();
    }

    // Đọc lại kết quả sau khi tạo lỗi: tài khoản phải bị xóa cùng nhật ký, không để lại một nửa.
    @Test
    void failureReadingBackTheNewAccountRemovesItAndTheLog() throws Exception {
        KEYCLOAK.failReadsAfterFirstWrite();

        createUser(admin, newUserJson("doclai1", "doclai1@example.com", "Mat-khau-1234", "READER"))
                .andExpect(status().isBadGateway());

        assertThat(KEYCLOAK.userNamed("doclai1")).isNull();
        assertThat(auditEntries()).isEmpty();
    }

    @Test
    void keycloakDownWhileCreatingIsBadGatewayAndWritesNothing() throws Exception {
        KEYCLOAK.breakMethod("POST");

        createUser(admin, newUserJson("hong1", "hong1@example.com", "Mat-khau-1234", "READER"))
                .andExpect(status().isBadGateway());

        assertThat(KEYCLOAK.userNamed("hong1")).isNull();
        assertThat(auditEntries()).isEmpty();
    }

    // CH-08 áp dụng cả khi tạo: người chỉ có USER_MANAGE không được tạo ra quản trị viên.
    @Test
    void userManagerWithoutRoleManageCannotCreateAnAdmin() throws Exception {
        role("TMP_USERMGR", "USER_MANAGE");
        String manager = tokenOf(UUID.randomUUID().toString(), "quanly01", "TMP_USERMGR");

        createUser(
                        manager,
                        newUserJson("leothang", "leothang@example.com", "Mat-khau-1234", "ADMIN"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
        // Vai trò chỉ có quyền người này đã có thì được.
        role("TMP_ONLYUSERS", "USER_MANAGE");
        createUser(
                        manager,
                        newUserJson(
                                "hopphap1",
                                "hopphap1@example.com",
                                "Mat-khau-1234",
                                "TMP_ONLYUSERS"))
                .andExpect(status().isCreated());

        assertThat(KEYCLOAK.userNamed("leothang")).isNull();
    }

    // Sửa: giữ nguyên thuộc tính khác; đổi email thì phải xác minh lại (CH-07).
    @Test
    void editingKeepsOtherAttributesAndResetsVerificationWhenTheEmailChanges() throws Exception {
        String id = KEYCLOAK.addUser("sua1", "sua1@example.com", "An", "Nguyễn", true, "READER");
        KEYCLOAK.setAttribute(id, "phongBan", "Thư viện");

        updateUser(
                        admin,
                        id,
                        "{\"email\":\"Moi@Example.com\",\"firstName\":\"Bình\",\"lastName\":\"Trần\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("sua1"))
                .andExpect(jsonPath("$.email").value("moi@example.com"))
                .andExpect(jsonPath("$.firstName").value("Bình"))
                .andExpect(jsonPath("$.lastName").value("Trần"))
                .andExpect(jsonPath("$.roles").value(contains("READER")));

        Map<String, Object> saved = KEYCLOAK.user(id);
        assertThat(saved.get("emailVerified")).isEqualTo(false);
        assertThat(saved.get("attributes")).isEqualTo(Map.of("phongBan", List.of("Thư viện")));
        assertThat(saved.get("enabled")).isEqualTo(true);
        assertThat(auditEntries())
                .singleElement()
                .satisfies(
                        entry ->
                                assertThat(entry)
                                        .containsEntry("action", "UPDATE")
                                        .containsEntry("entity_id", "sua1"));
    }

    // Sửa xong ở Keycloak rồi mà đọc lại lỗi thì vẫn phải giữ nhật ký.
    @Test
    void readFailingAfterTheEditDoesNotLoseTheLog() throws Exception {
        String id = KEYCLOAK.addUser("sua2", "sua2@example.com", "An", "Nguyễn", true, "READER");
        KEYCLOAK.failReadsAfterFirstWrite();

        updateUser(
                        admin,
                        id,
                        "{\"email\":\"moi2@example.com\",\"firstName\":\"Bình\",\"lastName\":\"Trần\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("moi2@example.com"))
                .andExpect(jsonPath("$.roles").value(contains("READER")));

        assertThat(KEYCLOAK.user(id).get("email")).isEqualTo("moi2@example.com");
        assertThat(auditEntries()).hasSize(1);
    }

    // Email chỉ đổi hoa thường không phải email mới: giữ trạng thái đã xác minh.
    @Test
    void sameEmailInAnotherCaseKeepsTheVerification() throws Exception {
        String id = KEYCLOAK.addUser("sua2", "sua2@example.com", "An", "Nguyễn", true, "READER");

        updateUser(
                        admin,
                        id,
                        "{\"email\":\"SUA2@example.com\",\"firstName\":\"Mới\",\"lastName\":\"Nguyễn\"}")
                .andExpect(status().isOk());

        assertThat(KEYCLOAK.user(id).get("emailVerified")).isEqualTo(true);
    }

    @Test
    void editingToAnotherUsersEmailIsAConflict() throws Exception {
        KEYCLOAK.addUser("co.ten", "da.co@example.com", "An", "Nguyễn", true, "READER");
        String id = KEYCLOAK.addUser("sua3", "sua3@example.com", "An", "Nguyễn", true, "READER");

        updateUser(
                        admin,
                        id,
                        "{\"email\":\"da.co@example.com\",\"firstName\":\"An\",\"lastName\":\"Nguyễn\"}")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errors[0].field").value("email"));
        assertThat(auditEntries()).isEmpty();
    }

    @Test
    void editingAnUnknownOrMalformedIdIsNotFound() throws Exception {
        String body = "{\"email\":\"a@example.com\",\"firstName\":\"An\",\"lastName\":\"Nguyễn\"}";

        updateUser(admin, UUID.randomUUID().toString(), body).andExpect(status().isNotFound());
        updateUser(admin, "abc", body).andExpect(status().isNotFound());
        updateUser(
                        admin,
                        (String) KEYCLOAK.userNamed("service-account-library-backend").get("id"),
                        body)
                .andExpect(status().isNotFound());
        updateUser(admin, UUID.randomUUID().toString(), "{}").andExpect(status().isBadRequest());
    }
}
