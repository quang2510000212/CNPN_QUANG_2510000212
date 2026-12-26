package vn.library.user;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import vn.library.common.BusinessException;
import vn.library.common.ErrorResponse;
import vn.library.common.ErrorResponses;
import vn.library.security.RolePermissionRepository;

/**
 * Luật gán vai trò (FR-08, FR-09, CH-08), dùng chung cho tạo người dùng và đổi vai trò. Kiểm hết
 * trước khi nơi gọi ghi bất cứ thứ gì.
 */
@Component
class RoleChangeGuard {

    private final KeycloakUserClient keycloak;
    private final RolePermissionRepository rolePermissions;

    RoleChangeGuard(KeycloakUserClient keycloak, RolePermissionRepository rolePermissions) {
        this.keycloak = keycloak;
        this.rolePermissions = rolePermissions;
    }

    /**
     * @param targetId người bị đổi vai trò; null khi đang tạo người dùng mới
     * @param current vai trò hiện có của người đó (rỗng khi tạo mới)
     * @param requested vai trò muốn có sau khi đổi
     * @return các vai trò muốn có, kèm id để gán
     */
    List<KeycloakRoleRef> check(
            Caller caller, String targetId, Set<String> current, Set<String> requested) {
        List<KeycloakRoleRef> wanted = requireExisting(requested);
        if (targetId != null
                && caller.is(targetId)
                && current.contains(ApplicationRoles.ADMIN)
                && !requested.contains(ApplicationRoles.ADMIN)) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "CANNOT_REMOVE_OWN_ADMIN",
                    "Không thể tự thu hồi vai trò ADMIN của chính mình");
        }
        if (!caller.canManageRoles()) {
            Set<String> changed = new TreeSet<>(requested);
            changed.addAll(current);
            Set<String> unchanged = new TreeSet<>(requested);
            unchanged.retainAll(current);
            changed.removeAll(unchanged);
            for (String role : changed) {
                if (!caller.permissions().containsAll(rolePermissions.findCodes(role))) {
                    throw forbidden(
                            "Bạn không được gán hoặc thu hồi vai trò "
                                    + role
                                    + " vì vai trò này có quyền bạn không có");
                }
            }
        }
        return wanted;
    }

    /**
     * Sửa hồ sơ, khóa, đặt lại mật khẩu: người không có ROLE_MANAGE không được làm với người có vai
     * trò chứa quyền mà họ không có, nếu không sửa email rồi đặt lại mật khẩu là chiếm được tài
     * khoản quyền cao hơn (mở rộng CH-08). Tự sửa mình thì quyền bằng nhau nên luôn được.
     */
    void checkCanActOn(Caller caller, String targetId, Set<String> targetRoles) {
        if (caller.canManageRoles() || caller.is(targetId)) {
            return;
        }
        for (String role : targetRoles) {
            if (!caller.permissions().containsAll(rolePermissions.findCodes(role))) {
                throw forbidden(
                        "Bạn không được thao tác trên người dùng có vai trò "
                                + role
                                + " vì vai trò này có quyền bạn không có");
            }
        }
    }

    private static BusinessException forbidden(String message) {
        return new BusinessException(
                HttpStatus.FORBIDDEN,
                ErrorResponses.forStatus(HttpStatus.FORBIDDEN).code(),
                message);
    }

    private List<KeycloakRoleRef> requireExisting(Set<String> requested) {
        List<KeycloakRoleRef> found = new ArrayList<>();
        List<ErrorResponse.FieldDetail> errors = new ArrayList<>();
        for (String name : new TreeSet<>(requested)) {
            // Vai trò nội bộ của Keycloak không phải vai trò của ứng dụng nên coi như không có.
            var role =
                    ApplicationRoles.isApplicationRole(name)
                            ? keycloak.findRole(name)
                            : java.util.Optional.<KeycloakRoleRef>empty();
            if (role.isPresent()) {
                found.add(role.get());
            } else {
                errors.add(
                        new ErrorResponse.FieldDetail(
                                "roles", "UNKNOWN_ROLE", "Vai trò " + name + " không tồn tại"));
            }
        }
        if (!errors.isEmpty()) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Dữ liệu không hợp lệ", errors);
        }
        return found;
    }
}
