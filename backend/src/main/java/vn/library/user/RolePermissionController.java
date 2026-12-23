package vn.library.user;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
@PreAuthorize("hasAuthority('ROLE_MANAGE')")
class RolePermissionController {

    private final RolePermissionService service;

    RolePermissionController(RolePermissionService service) {
        this.service = service;
    }

    @GetMapping("/api/permissions")
    List<PermissionResponse> permissions() {
        return service.listPermissions();
    }

    @GetMapping("/api/role-permissions")
    List<RolePermissionsResponse> rolePermissions() {
        return service.listRolePermissions();
    }

    @PutMapping("/api/roles/{name}/permissions")
    RolePermissionsResponse setPermissions(
            @PathVariable String name, @Valid @RequestBody SetPermissionsRequest request) {
        return service.setPermissions(name, request.permissionCodes());
    }
}
