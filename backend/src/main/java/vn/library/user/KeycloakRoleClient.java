package vn.library.user;

import java.util.List;
import java.util.Optional;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import vn.library.keycloak.KeycloakAdminClient;

/** Vai trò realm qua Keycloak Admin API. */
@Component
class KeycloakRoleClient {

    private static final String ROLES = "/admin/realms/{realm}/roles";
    private static final String ROLE = ROLES + "/{name}";

    private final KeycloakAdminClient admin;

    KeycloakRoleClient(KeycloakAdminClient admin) {
        this.admin = admin;
    }

    List<KeycloakRole> findAll() {
        return admin.call(
                () ->
                        admin.http()
                                .get()
                                .uri(ROLES, admin.realm())
                                .retrieve()
                                .body(new ParameterizedTypeReference<List<KeycloakRole>>() {}));
    }

    Optional<KeycloakRole> find(String name) {
        try {
            return Optional.of(
                    admin.call(
                            () ->
                                    admin.http()
                                            .get()
                                            .uri(ROLE, admin.realm(), name)
                                            .retrieve()
                                            .body(KeycloakRole.class)));
        } catch (HttpClientErrorException.NotFound e) {
            return Optional.empty();
        }
    }

    /** Ném {@link HttpClientErrorException.Conflict} nếu tên đã có. */
    void create(KeycloakRole role) {
        admin.call(
                () ->
                        admin.http()
                                .post()
                                .uri(ROLES, admin.realm())
                                .contentType(MediaType.APPLICATION_JSON)
                                .body(role)
                                .retrieve()
                                .toBodilessEntity());
    }

    void update(KeycloakRole role) {
        admin.call(
                () ->
                        admin.http()
                                .put()
                                .uri(ROLE, admin.realm(), role.name())
                                .contentType(MediaType.APPLICATION_JSON)
                                .body(role)
                                .retrieve()
                                .toBodilessEntity());
    }

    void delete(String name) {
        admin.call(
                () ->
                        admin.http()
                                .delete()
                                .uri(ROLE, admin.realm(), name)
                                .retrieve()
                                .toBodilessEntity());
    }
}
