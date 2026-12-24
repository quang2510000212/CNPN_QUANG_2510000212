package vn.library.audit;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.util.Map;

/** Sự kiện đăng nhập trong Admin API. {@code time} là mili giây từ 1970. */
@JsonIgnoreProperties(ignoreUnknown = true)
record KeycloakEvent(
        String id,
        long time,
        String type,
        String clientId,
        String userId,
        String ipAddress,
        String sessionId,
        String error,
        Map<String, Object> details) {

    /** Tên đăng nhập người dùng gõ; có thể trống, nhất là khi đăng nhập sai. */
    String username() {
        return details != null && details.get("username") instanceof String name && !name.isBlank()
                ? name
                : null;
    }
}
