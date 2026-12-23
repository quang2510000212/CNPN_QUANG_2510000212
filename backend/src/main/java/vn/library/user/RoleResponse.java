package vn.library.user;

record RoleResponse(String name, String description, boolean system) {

    static RoleResponse from(KeycloakRole role) {
        return new RoleResponse(
                role.name(), role.description(), ApplicationRoles.isSystem(role.name()));
    }
}
