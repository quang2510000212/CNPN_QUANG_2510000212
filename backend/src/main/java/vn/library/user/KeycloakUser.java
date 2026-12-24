package vn.library.user;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Người dùng trong Admin API. Giữ nguyên mọi thuộc tính Keycloak trả về để khi sửa rồi ghi lại
 * không làm mất thuộc tính mà ứng dụng không biết.
 */
record KeycloakUser(@JsonValue Map<String, Object> data) {

    // Tên đăng nhập của tài khoản dịch vụ: Keycloak không cho xem chúng là người dùng thường.
    private static final String SERVICE_ACCOUNT_PREFIX = "service-account-";

    @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
    KeycloakUser {
        data = new LinkedHashMap<>(data);
    }

    String id() {
        return (String) data.get("id");
    }

    String username() {
        return (String) data.get("username");
    }

    String email() {
        return (String) data.get("email");
    }

    String firstName() {
        return (String) data.get("firstName");
    }

    String lastName() {
        return (String) data.get("lastName");
    }

    boolean enabled() {
        return Boolean.TRUE.equals(data.get("enabled"));
    }

    Instant createdAt() {
        return data.get("createdTimestamp") instanceof Number millis
                ? Instant.ofEpochMilli(millis.longValue())
                : null;
    }

    boolean isServiceAccount() {
        return username() != null && username().startsWith(SERVICE_ACCOUNT_PREFIX);
    }

    KeycloakUser withProfile(String email, String firstName, String lastName, boolean verified) {
        KeycloakUser copy = new KeycloakUser(data);
        copy.data.put("email", email);
        copy.data.put("firstName", firstName);
        copy.data.put("lastName", lastName);
        copy.data.put("emailVerified", verified);
        return copy;
    }

    boolean emailVerified() {
        return Boolean.TRUE.equals(data.get("emailVerified"));
    }

    KeycloakUser withEnabled(boolean enabled) {
        KeycloakUser copy = new KeycloakUser(data);
        copy.data.put("enabled", enabled);
        return copy;
    }
}
