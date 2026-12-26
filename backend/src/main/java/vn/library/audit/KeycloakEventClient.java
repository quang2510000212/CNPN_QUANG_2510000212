package vn.library.audit;

import java.util.List;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.stereotype.Component;
import vn.library.keycloak.KeycloakAdminClient;

/** Sự kiện đăng nhập qua Keycloak Admin API. */
@Component
class KeycloakEventClient {

    private final KeycloakAdminClient admin;

    KeycloakEventClient(KeycloakAdminClient admin) {
        this.admin = admin;
    }

    /**
     * Sự kiện {@code LOGIN} và {@code LOGIN_ERROR}, mới nhất trước.
     *
     * @param fromMillis chỉ lấy sự kiện từ thời điểm này (mili giây); null là lấy hết
     */
    List<KeycloakEvent> findLogins(Long fromMillis, int first, int max) {
        return admin.call(
                () ->
                        admin.http()
                                .get()
                                .uri(
                                        builder -> {
                                            builder.path("/admin/realms/{realm}/events")
                                                    .queryParam("type", "LOGIN", "LOGIN_ERROR")
                                                    .queryParam("first", first)
                                                    .queryParam("max", max);
                                            if (fromMillis != null) {
                                                builder.queryParam("dateFrom", fromMillis);
                                            }
                                            return builder.build(admin.realm());
                                        })
                                .retrieve()
                                .body(new ParameterizedTypeReference<List<KeycloakEvent>>() {}));
    }
}
