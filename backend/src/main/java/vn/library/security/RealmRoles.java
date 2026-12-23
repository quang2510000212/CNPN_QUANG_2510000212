package vn.library.security;

import java.util.Collection;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.security.oauth2.jwt.Jwt;

/** Vai trò trong claim {@code realm_access.roles} của Keycloak. */
public final class RealmRoles {

    private RealmRoles() {}

    /** Token không có claim này, hoặc claim sai dạng, thì không có vai trò nào. */
    public static Set<String> of(Jwt token) {
        if (token.getClaim("realm_access") instanceof Map<?, ?> access
                && access.get("roles") instanceof Collection<?> roles) {
            return roles.stream()
                    .filter(String.class::isInstance)
                    .map(String.class::cast)
                    .collect(Collectors.toUnmodifiableSet());
        }
        return Set.of();
    }
}
