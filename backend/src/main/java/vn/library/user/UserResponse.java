package vn.library.user;

import java.time.Instant;
import java.util.List;

/** {@code roles} chỉ gồm vai trò của ứng dụng, đã sắp xếp. */
record UserResponse(
        String id,
        String username,
        String email,
        String firstName,
        String lastName,
        boolean enabled,
        List<String> roles,
        Instant createdAt) {

    static UserResponse from(KeycloakUser user, List<String> roles) {
        return new UserResponse(
                user.id(),
                user.username(),
                user.email(),
                user.firstName(),
                user.lastName(),
                user.enabled(),
                roles,
                user.createdAt());
    }
}
