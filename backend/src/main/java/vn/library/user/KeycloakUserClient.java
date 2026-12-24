package vn.library.user;

import java.net.URI;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.util.UriBuilder;
import vn.library.keycloak.KeycloakAdminClient;

/**
 * Người dùng qua Keycloak Admin API. Mọi tham số đi qua mẫu địa chỉ nên được mã hóa; 404 và 409 ném
 * ra cho nơi gọi, các lỗi khác đã thành 502.
 */
@Component
class KeycloakUserClient {

    private static final String USERS = "/admin/realms/{realm}/users";
    private static final String USER = USERS + "/{id}";
    private static final String USER_ROLES = USER + "/role-mappings/realm";
    private static final String ROLE = "/admin/realms/{realm}/roles/{name}";
    // Keycloak giới hạn mỗi trang kết quả; lấy hết thì đọc từng trang cho tới khi hết.
    private static final int BATCH = 100;

    private final KeycloakAdminClient admin;

    KeycloakUserClient(KeycloakAdminClient admin) {
        this.admin = admin;
    }

    String realm() {
        return admin.realm();
    }

    List<KeycloakUser> search(String search, Boolean enabled, int first, int max) {
        return admin.call(
                () ->
                        admin.http()
                                .get()
                                .uri(filtered(USERS, search, enabled, first, max))
                                .retrieve()
                                .body(new ParameterizedTypeReference<List<KeycloakUser>>() {}));
    }

    /** Người dùng có đúng tên đăng nhập này (không phân biệt hoa thường, như Keycloak). */
    Optional<KeycloakUser> findByUsername(String username) {
        List<KeycloakUser> found =
                admin.call(
                        () ->
                                admin.http()
                                        .get()
                                        .uri(
                                                USERS + "?username={username}&exact=true",
                                                admin.realm(),
                                                username)
                                        .retrieve()
                                        .body(
                                                new ParameterizedTypeReference<
                                                        List<KeycloakUser>>() {}));
        return found.stream().findFirst();
    }

    long count(String search, Boolean enabled) {
        return admin.call(
                () ->
                        admin.http()
                                .get()
                                .uri(filtered(USERS + "/count", search, enabled, null, null))
                                .retrieve()
                                .body(Long.class));
    }

    // Từ khóa người dùng gõ đi vào biến của mẫu địa chỉ, nên được mã hóa đủ (+, &, %, dấu cách).
    private Function<UriBuilder, URI> filtered(
            String path, String search, Boolean enabled, Integer first, Integer max) {
        return builder -> {
            Map<String, Object> variables = new HashMap<>();
            variables.put("realm", admin.realm());
            builder.path(path);
            if (first != null) {
                builder.queryParam("first", first).queryParam("max", max);
            }
            if (search != null) {
                builder.queryParam("search", "{search}");
                variables.put("search", search);
            }
            if (enabled != null) {
                builder.queryParam("enabled", "{enabled}");
                variables.put("enabled", enabled);
            }
            return builder.build(variables);
        };
    }

    /** Mọi người dùng có vai trò này (trực tiếp), đọc hết các trang. */
    List<KeycloakUser> findByRole(String roleName) {
        List<KeycloakUser> all = new ArrayList<>();
        try {
            for (int first = 0; ; first += BATCH) {
                int offset = first;
                List<KeycloakUser> batch =
                        admin.call(
                                () ->
                                        admin.http()
                                                .get()
                                                .uri(
                                                        ROLE + "/users?first={first}&max={max}",
                                                        admin.realm(),
                                                        roleName,
                                                        offset,
                                                        BATCH)
                                                .retrieve()
                                                .body(
                                                        new ParameterizedTypeReference<
                                                                List<KeycloakUser>>() {}));
                all.addAll(batch);
                if (batch.size() < BATCH) {
                    return all;
                }
            }
        } catch (HttpClientErrorException.NotFound e) {
            return List.of();
        }
    }

    Optional<KeycloakUser> find(String id) {
        try {
            return Optional.of(
                    admin.call(
                            () ->
                                    admin.http()
                                            .get()
                                            .uri(USER, admin.realm(), id)
                                            .retrieve()
                                            .body(KeycloakUser.class)));
        } catch (HttpClientErrorException.NotFound e) {
            return Optional.empty();
        }
    }

    /**
     * Tạo người dùng, trả {@code id}. Ném {@link HttpClientErrorException.Conflict} nếu trùng tên
     * đăng nhập hoặc email, {@link HttpClientErrorException.BadRequest} nếu Keycloak từ chối dữ
     * liệu (ví dụ mật khẩu không đạt chính sách).
     */
    String create(Map<String, Object> user) {
        ResponseEntity<Void> response =
                admin.callAllowingBadRequest(
                        () ->
                                admin.http()
                                        .post()
                                        .uri(USERS, admin.realm())
                                        .contentType(MediaType.APPLICATION_JSON)
                                        .body(user)
                                        .retrieve()
                                        .toBodilessEntity());
        URI location = response.getHeaders().getLocation();
        String path = location == null ? "" : location.getPath();
        return path.substring(path.lastIndexOf('/') + 1);
    }

    /** Ném {@link HttpClientErrorException.Conflict} nếu email đã có người dùng. */
    void update(KeycloakUser user) {
        admin.callAllowingBadRequest(
                () ->
                        admin.http()
                                .put()
                                .uri(USER, admin.realm(), user.id())
                                .contentType(MediaType.APPLICATION_JSON)
                                .body(user)
                                .retrieve()
                                .toBodilessEntity());
    }

    void delete(String id) {
        admin.call(
                () ->
                        admin.http()
                                .delete()
                                .uri(USER, admin.realm(), id)
                                .retrieve()
                                .toBodilessEntity());
    }

    /** Kết thúc mọi phiên đăng nhập của người dùng. */
    void logout(String id) {
        admin.call(
                () ->
                        admin.http()
                                .post()
                                .uri(USER + "/logout", admin.realm(), id)
                                .retrieve()
                                .toBodilessEntity());
    }

    /** Keycloak gửi email chứa liên kết đặt lại mật khẩu. 400 nếu người dùng chưa có email. */
    void sendPasswordResetEmail(String id) {
        admin.callAllowingBadRequest(
                () ->
                        admin.http()
                                .put()
                                .uri(USER + "/execute-actions-email", admin.realm(), id)
                                .contentType(MediaType.APPLICATION_JSON)
                                .body(List.of("UPDATE_PASSWORD"))
                                .retrieve()
                                .toBodilessEntity());
    }

    Optional<KeycloakRoleRef> findRole(String name) {
        try {
            return Optional.of(
                    admin.call(
                            () ->
                                    admin.http()
                                            .get()
                                            .uri(ROLE, admin.realm(), name)
                                            .retrieve()
                                            .body(KeycloakRoleRef.class)));
        } catch (HttpClientErrorException.NotFound e) {
            return Optional.empty();
        }
    }

    /** Vai trò gán trực tiếp cho người dùng, không gồm vai trò thừa hưởng từ vai trò gộp. */
    List<KeycloakRoleRef> directRoles(String id) {
        return admin.call(
                () ->
                        admin.http()
                                .get()
                                .uri(USER_ROLES, admin.realm(), id)
                                .retrieve()
                                .body(new ParameterizedTypeReference<List<KeycloakRoleRef>>() {}));
    }

    void addRoles(String id, List<KeycloakRoleRef> roles) {
        if (roles.isEmpty()) {
            return;
        }
        admin.call(
                () ->
                        admin.http()
                                .post()
                                .uri(USER_ROLES, admin.realm(), id)
                                .contentType(MediaType.APPLICATION_JSON)
                                .body(roles)
                                .retrieve()
                                .toBodilessEntity());
    }

    void removeRoles(String id, List<KeycloakRoleRef> roles) {
        if (roles.isEmpty()) {
            return;
        }
        admin.call(
                () ->
                        admin.http()
                                .method(HttpMethod.DELETE)
                                .uri(USER_ROLES, admin.realm(), id)
                                .contentType(MediaType.APPLICATION_JSON)
                                .body(roles)
                                .retrieve()
                                .toBodilessEntity());
    }
}
