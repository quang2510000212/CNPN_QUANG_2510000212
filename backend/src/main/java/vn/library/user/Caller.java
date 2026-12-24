package vn.library.user;

import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

/** Người đang gọi API: id Keycloak và các mã quyền hiện có của họ. */
record Caller(String userId, Set<String> permissions) {

    private static final String ROLE_MANAGE = "ROLE_MANAGE";

    static Caller of(JwtAuthenticationToken authentication) {
        return new Caller(
                authentication.getToken().getSubject(),
                authentication.getAuthorities().stream()
                        .map(GrantedAuthority::getAuthority)
                        .collect(Collectors.toUnmodifiableSet()));
    }

    boolean canManageRoles() {
        return permissions.contains(ROLE_MANAGE);
    }

    boolean is(String id) {
        return userId.equalsIgnoreCase(id);
    }
}
