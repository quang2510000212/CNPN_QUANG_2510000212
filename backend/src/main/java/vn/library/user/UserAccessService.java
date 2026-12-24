package vn.library.user;

import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.HttpClientErrorException;
import vn.library.audit.AuditAction;
import vn.library.audit.AuditLogService;
import vn.library.common.BusinessException;

/**
 * Khóa tài khoản, đổi vai trò, đặt lại mật khẩu (FR-09). Cùng quy tắc với {@link UserService}: ghi
 * nhật ký trước, gọi Keycloak sau, trong một giao dịch.
 */
@Service
class UserAccessService {

    private static final Logger log = LoggerFactory.getLogger(UserAccessService.class);

    private final UserService users;
    private final KeycloakUserClient keycloak;
    private final RoleChangeGuard roleGuard;
    private final AuditLogService auditLog;

    UserAccessService(
            UserService users,
            KeycloakUserClient keycloak,
            RoleChangeGuard roleGuard,
            AuditLogService auditLog) {
        this.users = users;
        this.keycloak = keycloak;
        this.roleGuard = roleGuard;
        this.auditLog = auditLog;
    }

    /** Khóa thì kết thúc luôn các phiên đang mở (hợp đồng API mục 11). */
    @Transactional
    public UserResponse setEnabled(Caller caller, String id, boolean enabled) {
        if (!enabled && caller.is(id)) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "CANNOT_LOCK_SELF",
                    "Không thể tự khóa tài khoản của chính mình");
        }
        KeycloakUser user = users.requireLocked(id);
        Set<String> roleSet = users.applicationRoles(user.id());
        roleGuard.checkCanActOn(caller, user.id(), roleSet);
        List<String> roles = List.copyOf(roleSet);
        auditLog.record(
                AuditAction.UPDATE,
                UserService.ENTITY,
                user.username(),
                enabled ? "Mở khóa tài khoản" : "Khóa tài khoản");
        KeycloakUser changed = user.withEnabled(enabled);
        users.writeRestoringOnTimeout(changed, user);
        if (!enabled) {
            try {
                keycloak.logout(user.id());
            } catch (RuntimeException failure) {
                // Lỗi thì giao dịch (cả nhật ký) bị hủy: trả tài khoản về như cũ cho khớp.
                users.restore(user);
                throw failure;
            }
        }
        return UserResponse.from(changed, roles);
    }

    @Transactional
    public UserResponse setRoles(Caller caller, String id, List<String> requestedRoles) {
        KeycloakUser user = users.requireLocked(id);
        Set<String> current = users.applicationRoles(user.id());
        Set<String> requested = new TreeSet<>(requestedRoles);
        List<KeycloakRoleRef> wanted = roleGuard.check(caller, user.id(), current, requested);
        if (current.equals(requested)) {
            return users.describe(user);
        }
        auditLog.record(
                AuditAction.PERMISSION_CHANGE,
                UserService.ENTITY,
                user.username(),
                "Vai trò: " + String.join(", ", current) + " → " + String.join(", ", requested));
        apply(user.id(), wanted);
        // Trả đúng tập vừa gán, không đọc lại Keycloak sau lệnh ghi cuối cùng.
        return UserResponse.from(user, List.copyOf(requested));
    }

    /** Keycloak gửi email đặt lại mật khẩu; ứng dụng không biết hay ghi mật khẩu mới. */
    @Transactional
    public void resetPassword(Caller caller, String id) {
        KeycloakUser user = users.requireLocked(id);
        roleGuard.checkCanActOn(caller, user.id(), users.applicationRoles(user.id()));
        // Keycloak từ chối cả hai trường hợp này bằng 400 như nhau: kiểm trước để báo đúng lý do.
        if (!user.enabled()) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "USER_DISABLED",
                    "Tài khoản đang bị khóa, hãy mở khóa trước khi đặt lại mật khẩu");
        }
        if (user.email() == null || user.email().isBlank()) {
            throw emailMissing();
        }
        auditLog.record(
                AuditAction.RESET_PASSWORD,
                UserService.ENTITY,
                user.username(),
                "Gửi email đặt lại mật khẩu");
        try {
            keycloak.sendPasswordResetEmail(user.id());
        } catch (HttpClientErrorException.NotFound e) {
            throw UserService.notFound();
        } catch (HttpClientErrorException.BadRequest e) {
            throw emailMissing();
        }
    }

    private static BusinessException emailMissing() {
        return new BusinessException(
                HttpStatus.BAD_REQUEST,
                "USER_EMAIL_MISSING",
                "Người dùng chưa có email để nhận liên kết đặt lại mật khẩu");
    }

    // Gán thêm trước rồi mới gỡ: lỗi giữa chừng thì người dùng không bị mất vai trò đang có.
    private void apply(String id, List<KeycloakRoleRef> wanted) {
        Set<String> wantedNames =
                wanted.stream().map(KeycloakRoleRef::name).collect(Collectors.toSet());
        List<KeycloakRoleRef> direct = keycloak.directRoles(id);
        Set<String> directNames =
                direct.stream().map(KeycloakRoleRef::name).collect(Collectors.toSet());
        List<KeycloakRoleRef> toAdd =
                wanted.stream().filter(role -> !directNames.contains(role.name())).toList();
        // Vai trò gộp mặc định mang theo READER nên cũng gỡ, như khi tạo người dùng.
        List<KeycloakRoleRef> toRemove =
                direct.stream()
                        .filter(
                                role ->
                                        role.name().equals(users.defaultRole())
                                                || (ApplicationRoles.isApplicationRole(role.name())
                                                        && !wantedNames.contains(role.name())))
                        .toList();
        keycloak.addRoles(id, toAdd);
        try {
            keycloak.removeRoles(id, toRemove);
        } catch (RuntimeException failure) {
            undoAdd(id, toAdd);
            throw failure;
        }
    }

    private void undoAdd(String id, List<KeycloakRoleRef> added) {
        try {
            keycloak.removeRoles(id, added);
        } catch (RuntimeException undoFailure) {
            log.error("Không hoàn tác được việc gán vai trò cho {}", id, undoFailure);
        }
    }
}
