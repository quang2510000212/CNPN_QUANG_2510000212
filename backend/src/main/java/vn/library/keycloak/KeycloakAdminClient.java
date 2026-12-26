package vn.library.keycloak;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.time.Clock;
import java.time.Instant;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import vn.library.common.BusinessException;
import vn.library.common.ErrorResponses;

/**
 * Cổng gọi Keycloak Admin API bằng service account của {@code library-backend}: lấy và giữ token,
 * xin lại một lần khi bị 401, đổi lỗi thành 502 {@code KEYCLOAK_UNAVAILABLE}. Vai trò, người dùng,
 * sự kiện đều đi qua đây.
 *
 * <p>Địa chỉ phải viết bằng mẫu {@code {biến}} của {@link RestClient} để mọi tham số được mã hóa;
 * không nối chuỗi vào đường dẫn hay query.
 */
@Component
@EnableConfigurationProperties(KeycloakProperties.class)
public class KeycloakAdminClient {

    private static final Logger log = LoggerFactory.getLogger(KeycloakAdminClient.class);
    // Xin token mới sớm hơn hạn một chút để không gửi token sắp hết hạn.
    private static final long EXPIRY_MARGIN_SECONDS = 30;

    private final KeycloakProperties properties;
    private final Clock clock;
    private final RestClient tokens;
    private final RestClient http;
    private final RestClient emailHttp;
    private AccessToken token;

    private record AccessToken(String value, Instant expiresAt) {}

    private record TokenResponse(
            @JsonProperty("access_token") String accessToken,
            @JsonProperty("expires_in") long expiresIn) {}

    KeycloakAdminClient(KeycloakProperties properties, Clock clock, RestClient.Builder builder) {
        this.properties = properties;
        this.clock = clock;
        SimpleClientHttpRequestFactory requests = new SimpleClientHttpRequestFactory();
        requests.setConnectTimeout(properties.timeout());
        requests.setReadTimeout(properties.timeout());
        RestClient.Builder base = builder.baseUrl(properties.adminUrl()).requestFactory(requests);
        this.tokens = base.clone().build();
        base.requestInterceptor(
                (request, body, execution) -> {
                    request.getHeaders().setBearerAuth(accessToken());
                    return execution.execute(request, body);
                });
        this.http = base.build();
        SimpleClientHttpRequestFactory emailRequests = new SimpleClientHttpRequestFactory();
        emailRequests.setConnectTimeout(properties.timeout());
        emailRequests.setReadTimeout(properties.emailTimeout());
        this.emailHttp = base.clone().requestFactory(emailRequests).build();
    }

    public String realm() {
        return properties.realm();
    }

    /** Client đã tự gắn token. Chỉ dùng bên trong {@link #call}. */
    public RestClient http() {
        return http;
    }

    /** Như {@link #http}, nhưng chờ đọc lâu hơn. Chỉ dùng bên trong {@link #callSendingEmail}. */
    public RestClient emailHttp() {
        return emailHttp;
    }

    /**
     * Chạy một yêu cầu Admin API. 404 và 409 được trả nguyên cho nơi gọi xử lý; mọi lỗi khác thành
     * 502.
     */
    public <T> T call(Supplier<T> request) {
        return execute(request, false);
    }

    /** Như {@link #call}, nhưng 400 cũng trả nguyên (Keycloak từ chối dữ liệu, ví dụ mật khẩu). */
    public <T> T callAllowingBadRequest(Supplier<T> request) {
        return execute(request, true);
    }

    /**
     * Như {@link #callAllowingBadRequest}, cho lệnh bảo Keycloak gửi email: 500 nghĩa là Keycloak
     * không gửi được thư, nên báo 502 {@code EMAIL_SEND_FAILED}.
     */
    public <T> T callSendingEmail(Supplier<T> request) {
        return callAllowingBadRequest(
                () -> {
                    try {
                        return request.get();
                    } catch (HttpServerErrorException.InternalServerError e) {
                        log.error("Keycloak không gửi được email", e);
                        throw new BusinessException(
                                HttpStatus.BAD_GATEWAY,
                                "EMAIL_SEND_FAILED",
                                "Không gửi được email đặt lại mật khẩu, vui lòng thử lại sau hoặc"
                                        + " kiểm tra cấu hình email");
                    }
                });
    }

    private <T> T execute(Supplier<T> request, boolean passBadRequest) {
        try {
            try {
                return request.get();
            } catch (HttpClientErrorException.Unauthorized expired) {
                // Token bị thu hồi trước hạn (ví dụ Keycloak khởi động lại): xin lại một lần.
                forgetToken();
                return request.get();
            }
        } catch (HttpClientErrorException.NotFound | HttpClientErrorException.Conflict e) {
            throw e;
        } catch (HttpClientErrorException.BadRequest e) {
            if (passBadRequest) {
                throw e;
            }
            throw unavailable(e);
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
                        tokens.post()
                                .uri(
                                        "/realms/{realm}/protocol/openid-connect/token",
                                        properties.realm())
                                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                                .body(form)
                                .retrieve()
                                .body(TokenResponse.class);
            } catch (RestClientException e) {
                // 404 ở đây là sai realm hoặc địa chỉ, không phải thiếu dữ liệu.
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
