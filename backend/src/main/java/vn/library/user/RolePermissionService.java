package vn.library.user;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.library.audit.AuditAction;
import vn.library.audit.AuditLogService;
import vn.library.common.BusinessException;
import vn.library.common.ErrorResponse;
import vn.library.security.PermissionService;
import vn.library.security.RolePermissionRepository;

/** Ma trận vai trò × quyền (FR-07). */
@Service
class RolePermissionService {

    private static final String ROLE_MANAGE = "ROLE_MANAGE";

    private final RoleService roles;
    private final KeycloakRoleClient keycloak;
    private final PermissionRepository permissions;
    private final RolePermissionRepository rolePermissions;
    private final PermissionService permissionCache;
    private final AuditLogService auditLog;

    RolePermissionService(
            RoleService roles,
            KeycloakRoleClient keycloak,
            PermissionRepository permissions,
            RolePermissionRepository rolePermissions,
            PermissionService permissionCache,
            AuditLogService auditLog) {
        this.roles = roles;
        this.keycloak = keycloak;
        this.permissions = permissions;
        this.rolePermissions = rolePermissions;
        this.permissionCache = permissionCache;
        this.auditLog = auditLog;
    }

    List<PermissionResponse> listPermissions() {
        return permissions.findAll();
    }

    /** Mỗi vai trò một phần tử, kể cả vai trò chưa có quyền. */
    List<RolePermissionsResponse> listRolePermissions() {
        Map<String, Set<String>> matrix = rolePermissions.findMatrix();
        return roles.listRoles().stream()
                .map(role -> response(role.name(), matrix.getOrDefault(role.name(), Set.of())))
                .toList();
    }

    @Transactional
    public RolePermissionsResponse setPermissions(String roleName, List<String> codes) {
        // Khóa trước khi đọc: lần lưu sau phải thấy kết quả của lần trước.
        rolePermissions.lockRole(roleName);
        ApplicationRoles.require(keycloak, roleName);
        Set<String> wanted = new TreeSet<>(codes);
        rejectUnknown(wanted);
        if (roleName.equals(ApplicationRoles.ADMIN) && !wanted.contains(ROLE_MANAGE)) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "ADMIN_ROLE_MANAGE_REQUIRED",
                    "Không thể bỏ quyền quản lý vai trò của ADMIN");
        }
        Set<String> current = rolePermissions.findCodes(roleName);
        Set<String> added = difference(wanted, current);
        Set<String> removed = difference(current, wanted);
        if (added.isEmpty() && removed.isEmpty()) {
            return response(roleName, wanted);
        }
        removed.forEach(code -> rolePermissions.revoke(roleName, code));
        added.forEach(code -> rolePermissions.grant(roleName, code));
        auditLog.record(
                AuditAction.PERMISSION_CHANGE,
                "ROLE",
                roleName,
                "Thêm: " + String.join(", ", added) + "; Bớt: " + String.join(", ", removed));
        permissionCache.evictAfterCommit();
        return response(roleName, wanted);
    }

    private void rejectUnknown(Set<String> codes) {
        Set<String> known =
                permissions.findAll().stream()
                        .map(PermissionResponse::code)
                        .collect(Collectors.toSet());
        List<ErrorResponse.FieldDetail> errors =
                difference(codes, known).stream()
                        .map(
                                code ->
                                        new ErrorResponse.FieldDetail(
                                                "permissionCodes",
                                                "UNKNOWN_PERMISSION",
                                                "Không có mã quyền " + code))
                        .toList();
        if (!errors.isEmpty()) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Dữ liệu không hợp lệ", errors);
        }
    }

    private static Set<String> difference(Set<String> from, Set<String> other) {
        Set<String> result = new TreeSet<>(from);
        result.removeAll(other);
        return result;
    }

    private static RolePermissionsResponse response(String roleName, Set<String> codes) {
        return new RolePermissionsResponse(roleName, codes.stream().sorted().toList());
    }
}
