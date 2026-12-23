package vn.library.user;

import java.util.List;

record RolePermissionsResponse(String roleName, List<String> permissionCodes) {}
