package vn.library.user;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.function.Function;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import vn.library.common.BusinessException;
import vn.library.common.ErrorResponses;

/**
 * Vai trò realm qua Keycloak Admin API, đăng nhập bằng service account của {@code library-backend}.
 * Mọi lỗi ngoài 404 và 409 thành 502 {@code KEYCLOAK_UNAVAILABLE}.
 */
@Component
@EnableConfigurationProperties(KeycloakProperties.class)
class KeycloakRoleClient {

    private static final Logger log = LoggerFactory.getLogger(KeycloakRoleClient.class);
    private static final String ROLES = "/admin/realms/{realm}/roles";
    private static final String ROLE = ROLES + "/{name}";
    // Xin token mới sớm hơn hạn một chút để không gửi token sắp hết hạn.
    private static final long EXPIRY_MARGIN_SECONDS = 30;

    private final KeycloakProperties properties;
    private final Clock clock;
    private final RestClient http;
    private AccessToken token;

    private record AccessToken(String value, Instant expiresAt) {}

    private record TokenResponse(
            @JsonProperty("access_token") String accessToken,
            @JsonProperty("expires_in") long expiresIn) {}

    KeycloakRoleClient(KeycloakProperties properties, Clock clock, RestClient.Builder builder) {
        this.properties = properties;
        this.clock = clock;
        SimpleClientHttpRequestFactory requests = new SimpleClientHttpRequestFactory();
        requests.setConnectTimeout(properties.timeout());
        requests.setReadTimeout(properties.timeout());
        this.http = builder.baseUrl(properties.adminUrl()).requestFactory(requests).build();
    }

    List<KeycloakRole> findAll() {
        return call(
                bearer ->
                        http.get()
                                .uri(ROLES, properties.realm())
                                .headers(headers -> headers.setBearerAuth(bearer))
                                .retrieve()
                                .body(new ParameterizedTypeReference<List<KeycloakRole>>() {}));
    }

    Optional<KeycloakRole> find(String name) {
        try {
            return Optional.of(
                    call(
                            bearer ->
                                    http.get()
                                            .uri(ROLE, properties.realm(), name)
                                            .headers(headers -> headers.setBearerAuth(bearer))
                                            .retrieve()
                                            .body(KeycloakRole.class)));
        } catch (HttpClientErrorException.NotFound e) {
            return Optional.empty();
        }
    }

    /** Ném {@link HttpClientErrorException.Conflict} nếu tên đã có. */
    void create(KeycloakRole role) {
        call(
                bearer ->
                        http.post()
                                .uri(ROLES, properties.realm())
                                .headers(headers -> headers.setBearerAuth(bearer))
                                .contentType(MediaType.APPLICATION_JSON)
                                .body(role)
                                .retrieve()
                                .toBodilessEntity());
    }

    void update(KeycloakRole role) {
        call(
                bearer ->
                        http.put()
                                .uri(ROLE, properties.realm(), role.name())
                                .headers(headers -> headers.setBearerAuth(bearer))
                                .contentType(MediaType.APPLICATION_JSON)
                                .body(role)
                                .retrieve()
                                .toBodilessEntity());
    }

    void delete(String name) {
        call(
                bearer ->
                        http.delete()
                                .uri(ROLE, properties.realm(), name)
                                .headers(headers -> headers.setBearerAuth(bearer))
                                .retrieve()
                                .toBodilessEntity());
    }

    private <T> T call(Function<String, T> request) {
        try {
            try {
                return request.apply(accessToken());
            } catch (HttpClientErrorException.Unauthorized expired) {
                // Token bị thu hồi trước hạn (ví dụ Keycloak khởi động lại): xin lại một lần.
                forgetToken();
                return request.apply(accessToken());
            }
        } catch (HttpClientErrorException.NotFound | HttpClientErrorException.Conflict e) {
            throw e;
        } catch (RestClientException e) {
            throw unavailable(e);
        }
    }

    private static BusinessException unavailable(RestClientException cause) {
        log.error("Gọi Keycloak Admin API thất bại", cause);
        return new BusinessException(
                HttpStatus.BAD_GATEWAY,
                ErrorResponses.keycloakUnavailable().code(),
                ErrorResponses.keycloakUnavailable().message());
    }

    private synchronized String accessToken() {
        Instant now = clock.instant();
        if (token == null || !now.isBefore(token.expiresAt())) {
            MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
            form.add("grant_type", "client_credentials");
            form.add("client_id", properties.clientId());
            form.add("client_secret", properties.clientSecret());
            TokenResponse response;
            try {
                response =
                        http.post()
                                .uri(
                                        "/realms/{realm}/protocol/openid-connect/token",
                                        properties.realm())
                                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                                .body(form)
                                .retrieve()
                                .body(TokenResponse.class);
            } catch (RestClientException e) {
                // 404 ở đây là sai realm hoặc địa chỉ, không phải thiếu vai trò.
                throw unavailable(e);
            }
            token =
                    new AccessToken(
                            response.accessToken(),
                            now.plusSeconds(response.expiresIn() - EXPIRY_MARGIN_SECONDS));
        }
        return token.value();
    }

    private synchronized void forgetToken() {
        token = null;
    }
}
