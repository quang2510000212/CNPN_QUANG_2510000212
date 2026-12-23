package vn.library.user;

import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.HttpClientErrorException;
import vn.library.audit.AuditAction;
import vn.library.audit.AuditLogService;
import vn.library.common.BusinessException;
import vn.library.security.PermissionService;
import vn.library.security.RolePermissionRepository;

/**
 * Vai trò nằm ở Keycloak, quyền và nhật ký ở PostgreSQL (FR-06). Luôn ghi PostgreSQL trước, gọi
 * Keycloak sau, trong một giao dịch: Keycloak lỗi thì ngoại lệ hủy phần đã ghi.
 */
@Service
class RoleService {

    private static final String ENTITY = "ROLE";

    private final KeycloakRoleClient keycloak;
    private final RolePermissionRepository rolePermissions;
    private final PermissionService permissionCache;
    private final AuditLogService auditLog;

    RoleService(
            KeycloakRoleClient keycloak,
            RolePermissionRepository rolePermissions,
            PermissionService permissionCache,
            AuditLogService auditLog) {
        this.keycloak = keycloak;
        this.rolePermissions = rolePermissions;
        this.permissionCache = permissionCache;
        this.auditLog = auditLog;
    }

    List<RoleResponse> listRoles() {
        return keycloak.findAll().stream()
                .filter(role -> ApplicationRoles.isApplicationRole(role.name()))
                .sorted(Comparator.comparing(KeycloakRole::name))
                .map(RoleResponse::from)
                .toList();
    }

    @Transactional
    public RoleResponse createRole(CreateRoleRequest request) {
        String name = request.name();
        KeycloakRole role = new KeycloakRole(name, request.description());
        rolePermissions.lockRole(name);
        // Dòng mồ côi cùng tên (vai trò từng bị xóa ngoài ứng dụng) không được sống lại.
        rolePermissions.revokeAll(name);
        permissionCache.evictAfterCommit();
        auditLog.record(AuditAction.CREATE, ENTITY, name, request.description());
        try {
            keycloak.create(role);
        } catch (HttpClientErrorException.Conflict e) {
            throw new BusinessException(HttpStatus.CONFLICT, "CONFLICT", "Tên vai trò đã tồn tại");
        }
        return RoleResponse.from(role);
    }

    @Transactional
    public RoleResponse updateRole(String name, UpdateRoleRequest request) {
        rolePermissions.lockRole(name);
        ApplicationRoles.require(keycloak, name);
        KeycloakRole role = new KeycloakRole(name, request.description());
        auditLog.record(AuditAction.UPDATE, ENTITY, name, request.description());
        keycloak.update(role);
        return RoleResponse.from(role);
    }

    @Transactional
    public void deleteRole(String name) {
        if (ApplicationRoles.isSystem(name)) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST, "SYSTEM_ROLE", "Không thể xóa vai trò hệ thống");
        }
        rolePermissions.lockRole(name);
        ApplicationRoles.require(keycloak, name);
        String revoked =
                rolePermissions.findCodes(name).stream().sorted().collect(Collectors.joining(", "));
        rolePermissions.revokeAll(name);
        permissionCache.evictAfterCommit();
        auditLog.record(AuditAction.DELETE, ENTITY, name, "Quyền bị gỡ: " + revoked);
        keycloak.delete(name);
    }
}
