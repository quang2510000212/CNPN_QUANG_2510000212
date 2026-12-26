package vn.library.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

// FR-09: khóa tài khoản, đổi vai trò, đặt lại mật khẩu.
class UserAccessTest extends UserApiTestSupport {

    private String readerId;

    @BeforeEach
    void seedUsers() {
        // Quản trị viên đang gọi cũng là một người dùng trong Keycloak, với id trong token.
        KEYCLOAK.addUser("admin01", "admin01@example.com", "Chi", "Lê", true, "ADMIN");
        readerId =
                KEYCLOAK.addUser(
                        "docgia01", "docgia01@example.com", "An", "Nguyễn", true, "READER");
    }

    // ---- TC-09-01: khóa, mở khóa ----

    // Khóa xong phải kết thúc các phiên đang mở, nếu không người bị khóa còn dùng được token cũ.
    @Test
    void lockingDisablesTheAccountAndEndsItsSessions() throws Exception {
        setEnabled(admin, readerId, false)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(false))
                .andExpect(jsonPath("$.roles").value(contains("READER")));

        assertThat(KEYCLOAK.user(readerId).get("enabled")).isEqualTo(false);
        assertThat(KEYCLOAK.loggedOutUsers()).containsExactly(readerId);
        assertThat(auditEntries())
                .singleElement()
                .satisfies(
                        entry ->
                                assertThat(entry)
                                        .containsEntry("username", "admin01")
                                        .containsEntry("action", "UPDATE")
                                        .containsEntry("entity_type", "USER")
                                        .containsEntry("entity_id", "docgia01")
                                        .containsEntry("detail", "Khóa tài khoản"));
    }

    @Test
    void unlockingEnablesTheAccountWithoutEndingSessions() throws Exception {
        String lockedId =
                KEYCLOAK.addUser("bikhoa", "bikhoa@example.com", "Dũng", "Võ", false, "READER");

        setEnabled(admin, lockedId, true).andExpect(jsonPath("$.enabled").value(true));

        assertThat(KEYCLOAK.user(lockedId).get("enabled")).isEqualTo(true);
        assertThat(KEYCLOAK.loggedOutUsers()).isEmpty();
    }

    // Quản trị viên tự khóa mình là mất quyền quản trị: chặn trước khi chạm Keycloak.
    @Test
    void nobodyCanLockTheirOwnAccount() throws Exception {
        String selfId = (String) KEYCLOAK.userNamed("admin01").get("id");

        setEnabled(tokenOf(selfId, "admin01", "ADMIN"), selfId, false)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("CANNOT_LOCK_SELF"));

        assertThat(KEYCLOAK.writes()).isEmpty();
        assertThat(auditEntries()).isEmpty();
    }

    @Test
    void lockWithMalformedUnknownOrServiceAccountIdIsNotFound() throws Exception {
        setEnabled(admin, "abc", false).andExpect(status().isNotFound());
        setEnabled(admin, UUID.randomUUID().toString(), false).andExpect(status().isNotFound());
        setEnabled(
                        admin,
                        (String) KEYCLOAK.userNamed("service-account-library-backend").get("id"),
                        false)
                .andExpect(status().isNotFound());
        send(put("/api/users/{id}/enabled", readerId), admin, "{}")
                .andExpect(status().isBadRequest());
    }

    // Kết thúc phiên lỗi thì cả thao tác coi như chưa làm: không còn dòng nhật ký "đã khóa".
    @Test
    void failureWhileEndingSessionsIsBadGatewayAndLeavesNoLog() throws Exception {
        KEYCLOAK.failOn("POST", "/logout");

        setEnabled(admin, readerId, false).andExpect(status().isBadGateway());

        assertThat(auditEntries()).isEmpty();
        // Khóa đã ghi ở Keycloak thì phải mở lại, để trạng thái khớp với nhật ký (không có gì).
        assertThat(KEYCLOAK.user(readerId).get("enabled")).isEqualTo(true);
    }

    // Đọc lại Keycloak sau khi ghi lỗi cũng không được làm mất nhật ký của việc đã làm xong.
    @Test
    void readFailingAfterTheWriteDoesNotLoseTheLogOfALock() throws Exception {
        KEYCLOAK.failReadsAfterFirstWrite();

        setEnabled(admin, readerId, false)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(false))
                .andExpect(jsonPath("$.roles").value(contains("READER")));

        assertThat(KEYCLOAK.user(readerId).get("enabled")).isEqualTo(false);
        assertThat(auditEntries()).hasSize(1);
    }

    @Test
    void readFailingAfterTheWriteDoesNotLoseTheLogOfARoleChange() throws Exception {
        KEYCLOAK.failReadsAfterFirstWrite();

        setRoles(admin, readerId, "LIBRARIAN")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.roles").value(contains("LIBRARIAN")));

        assertThat(KEYCLOAK.directRolesOf(readerId)).containsExactly("LIBRARIAN");
        assertThat(auditEntries())
                .singleElement()
                .satisfies(entry -> assertThat(entry).containsEntry("action", "PERMISSION_CHANGE"));
    }

    // ---- TC-09-02: đổi vai trò và chống leo thang quyền (CH-08) ----

    @Test
    void rolesAreReplacedAndTheDefaultRoleIsDropped() throws Exception {
        String selfRegistered =
                KEYCLOAK.addUser("tudangky", "tdk@example.com", "Cường", "Phạm", true);

        setRoles(admin, selfRegistered, "LIBRARIAN")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.roles").value(contains("LIBRARIAN")));

        // Còn vai trò gộp thì vẫn mang READER theo, nên không chỉ có LIBRARIAN.
        assertThat(KEYCLOAK.directRolesOf(selfRegistered)).containsExactly("LIBRARIAN");
        assertThat(auditEntries())
                .singleElement()
                .satisfies(
                        entry ->
                                assertThat(entry)
                                        .containsEntry("action", "PERMISSION_CHANGE")
                                        .containsEntry("entity_id", "tudangky"));
    }

    // Người tự đăng ký giữ READER và thêm vai trò: READER phải được gán trực tiếp trước khi gỡ vai
    // trò gộp.
    @Test
    void selfRegisteredUserKeepsReaderWhenAnotherRoleIsAdded() throws Exception {
        String selfRegistered =
                KEYCLOAK.addUser("tudangky", "tdk@example.com", "Cường", "Phạm", true);

        setRoles(admin, selfRegistered, "READER", "LIBRARIAN")
                .andExpect(jsonPath("$.roles").value(contains("LIBRARIAN", "READER")));

        assertThat(KEYCLOAK.directRolesOf(selfRegistered))
                .containsExactlyInAnyOrder("READER", "LIBRARIAN");
    }

    @Test
    void unchangedRolesWriteNothing() throws Exception {
        setRoles(admin, readerId, "READER").andExpect(status().isOk());

        assertThat(KEYCLOAK.writes()).isEmpty();
        assertThat(auditEntries()).isEmpty();
    }

    @Test
    void emptyUnknownAndInternalRolesAreRejectedWithoutWriting() throws Exception {
        send(put("/api/users/{id}/roles", readerId), admin, "{\"roles\":[]}")
                .andExpect(status().isBadRequest());
        setRoles(admin, readerId, "NOPE").andExpect(status().isBadRequest());
        setRoles(admin, readerId, "READER", "default-roles-library")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("roles"));

        assertThat(KEYCLOAK.writes()).isEmpty();
        assertThat(KEYCLOAK.directRolesOf(readerId)).containsExactly("READER");
    }

    // CH-08: ai không có ROLE_MANAGE thì không gán được vai trò có quyền mình không có.
    @Test
    void userManagerCannotGrantARoleWithPermissionsTheyLack() throws Exception {
        role("TMP_USERMGR", "USER_MANAGE");
        String manager = tokenOf(UUID.randomUUID().toString(), "quanly01", "TMP_USERMGR");

        setRoles(manager, readerId, "ADMIN")
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
        setRoles(manager, readerId, "LIBRARIAN").andExpect(status().isForbidden());

        assertThat(KEYCLOAK.writes()).isEmpty();
        assertThat(KEYCLOAK.directRolesOf(readerId)).containsExactly("READER");
    }

    // CH-08: thu hồi cũng bị giới hạn, nếu không người này gỡ được vai trò quản trị của người khác.
    @Test
    void userManagerCannotRevokeARoleWithPermissionsTheyLack() throws Exception {
        role("TMP_USERMGR", "USER_MANAGE");
        role("TMP_LIGHT", "USER_MANAGE");
        String manager = tokenOf(UUID.randomUUID().toString(), "quanly01", "TMP_USERMGR");
        String otherAdmin =
                KEYCLOAK.addUser("admin02", "admin02@example.com", "Hà", "Đỗ", true, "ADMIN");

        setRoles(manager, otherAdmin, "TMP_LIGHT").andExpect(status().isForbidden());

        assertThat(KEYCLOAK.directRolesOf(otherAdmin)).containsExactly("ADMIN");
    }

    // CH-08: chỉ xét vai trò thật sự đổi; vai trò giữ nguyên không bị coi là "gán".
    @Test
    void rolesThatDoNotChangeAreNotChecked() throws Exception {
        role("TMP_USERMGR", "USER_MANAGE");
        role("TMP_LIGHT", "USER_MANAGE");
        String manager = tokenOf(UUID.randomUUID().toString(), "quanly01", "TMP_USERMGR");
        String otherAdmin =
                KEYCLOAK.addUser("admin02", "admin02@example.com", "Hà", "Đỗ", true, "ADMIN");

        setRoles(manager, otherAdmin, "ADMIN", "TMP_LIGHT")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.roles").value(contains("ADMIN", "TMP_LIGHT")));
    }

    // CH-08: quyền của vai trò lấy từ ma trận hiện tại, không phải ma trận lúc khởi động.
    @Test
    void escalationCheckUsesTheCurrentMatrix() throws Exception {
        role("TMP_USERMGR", "USER_MANAGE");
        role("TMP_LIGHT", "USER_MANAGE");
        role("TMP_OTHER", "USER_MANAGE");
        String manager = tokenOf(UUID.randomUUID().toString(), "quanly01", "TMP_USERMGR");
        String target =
                KEYCLOAK.addUser(
                        "muctieu", "muctieu@example.com", "Mục", "Tiêu", true, "TMP_OTHER");
        setRoles(manager, target, "TMP_LIGHT").andExpect(status().isOk());

        jdbc.update("INSERT INTO role_permission VALUES ('TMP_LIGHT', 'AUDIT_VIEW')");
        permissionCache.evictAfterCommit();

        setRoles(manager, target, "TMP_OTHER").andExpect(status().isForbidden());
    }

    @Test
    void holderOfRoleManageMayGrantAnyRole() throws Exception {
        setRoles(admin, readerId, "ADMIN").andExpect(jsonPath("$.roles").value(contains("ADMIN")));
    }

    @Test
    void nobodyCanRevokeTheirOwnAdminRole() throws Exception {
        String selfId = (String) KEYCLOAK.userNamed("admin01").get("id");
        String self = tokenOf(selfId, "admin01", "ADMIN");

        setRoles(self, selfId, "LIBRARIAN")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("CANNOT_REMOVE_OWN_ADMIN"));
        // Giữ ADMIN và thêm vai trò khác thì được.
        setRoles(self, selfId, "ADMIN", "LIBRARIAN").andExpect(status().isOk());

        assertThat(KEYCLOAK.directRolesOf(selfId)).containsExactlyInAnyOrder("ADMIN", "LIBRARIAN");
    }

    // Gỡ vai trò cũ lỗi giữa chừng thì hoàn tác phần đã gán thêm và trả 502.
    @Test
    void failureWhileRevokingUndoesTheGrant() throws Exception {
        KEYCLOAK.failOn("DELETE", "/role-mappings/realm");

        setRoles(admin, readerId, "LIBRARIAN").andExpect(status().isBadGateway());

        assertThat(KEYCLOAK.directRolesOf(readerId)).contains("READER");
        assertThat(auditEntries()).isEmpty();
    }

    // ---- TC-09-03: đặt lại mật khẩu ----

    @Test
    void resettingThePasswordAsksKeycloakToEmailTheUser() throws Exception {
        send(post("/api/users/{id}/reset-password", readerId), admin, null)
                .andExpect(status().isNoContent());

        assertThat(KEYCLOAK.passwordEmailsSentTo()).containsExactly(readerId);
        assertThat(auditEntries())
                .singleElement()
                .satisfies(
                        entry ->
                                assertThat(entry)
                                        .containsEntry("action", "RESET_PASSWORD")
                                        .containsEntry("entity_id", "docgia01"));
    }

    @Test
    void resetFailsCleanlyWhenKeycloakCannotSendOrTheUserHasNoEmail() throws Exception {
        String noEmail = KEYCLOAK.addUser("khongmail", null, "Không", "Mail", true, "READER");

        send(post("/api/users/{id}/reset-password", noEmail), admin, null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("USER_EMAIL_MISSING"));
        KEYCLOAK.failOn("PUT", "/execute-actions-email");
        send(post("/api/users/{id}/reset-password", readerId), admin, null)
                .andExpect(status().isBadGateway());
        send(post("/api/users/{id}/reset-password", "abc"), admin, null)
                .andExpect(status().isNotFound());

        assertThat(auditEntries()).isEmpty();
    }

    // AC-09-6: Keycloak trả 500 khi máy chủ email lỗi; báo đúng nguyên nhân, không ghi nhật ký.
    @Test
    void resetReportsThatTheEmailCouldNotBeSent() throws Exception {
        KEYCLOAK.failOn("PUT", "/execute-actions-email", 500);

        send(post("/api/users/{id}/reset-password", readerId), admin, null)
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.code").value("EMAIL_SEND_FAILED"))
                .andExpect(
                        jsonPath("$.message")
                                .value(
                                        "Không gửi được email đặt lại mật khẩu, vui lòng thử lại"
                                                + " sau hoặc kiểm tra cấu hình email"));

        assertThat(auditEntries()).isEmpty();
    }

    // Máy chủ email treo thì Keycloak trả 500 muộn hơn thời gian chờ thường: vẫn phải chờ được.
    @Test
    void resetWaitsLongerThanTheUsualTimeoutForTheEmailError() throws Exception {
        KEYCLOAK.failOn("PUT", "/execute-actions-email", 500);
        KEYCLOAK.delayOn("/execute-actions-email", 2000);

        send(post("/api/users/{id}/reset-password", readerId), admin, null)
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.code").value("EMAIL_SEND_FAILED"));
    }

    @Test
    void resetReportsKeycloakUnavailableForOtherServerErrors() throws Exception {
        KEYCLOAK.failOn("PUT", "/execute-actions-email", 503);

        send(post("/api/users/{id}/reset-password", readerId), admin, null)
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.code").value("KEYCLOAK_UNAVAILABLE"))
                .andExpect(
                        jsonPath("$.message")
                                .value("Keycloak không phản hồi, vui lòng thử lại sau"));

        assertThat(auditEntries()).isEmpty();
    }

    private ResultActions setEnabled(String token, String id, boolean enabled) throws Exception {
        return send(put("/api/users/{id}/enabled", id), token, "{\"enabled\":" + enabled + "}");
    }

    private ResultActions setRoles(String token, String id, String... roles) throws Exception {
        return send(
                put("/api/users/{id}/roles", id),
                token,
                "{\"roles\":[\"" + String.join("\",\"", roles) + "\"]}");
    }
}
