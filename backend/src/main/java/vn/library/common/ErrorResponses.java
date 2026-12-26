package vn.library.common;

import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;

/** Mã và thông báo mặc định cho các lỗi không mang mã nghiệp vụ. */
public final class ErrorResponses {

    private ErrorResponses() {}

    public static ErrorResponse keycloakUnavailable() {
        return ErrorResponse.of(
                502, "KEYCLOAK_UNAVAILABLE", "Keycloak không phản hồi, vui lòng thử lại sau");
    }

    public static ErrorResponse forStatus(HttpStatusCode status) {
        int value = status.value();
        return switch (value) {
            case 400 -> ErrorResponse.of(value, "VALIDATION_ERROR", "Dữ liệu không hợp lệ");
            case 401 ->
                    ErrorResponse.of(
                            value, "UNAUTHENTICATED", "Bạn chưa đăng nhập hoặc phiên đã hết hạn");
            case 403 ->
                    ErrorResponse.of(
                            value, "FORBIDDEN", "Bạn không có quyền thực hiện thao tác này");
            case 404 -> ErrorResponse.of(value, "NOT_FOUND", "Không tìm thấy dữ liệu yêu cầu");
            case 405 ->
                    ErrorResponse.of(value, "METHOD_NOT_ALLOWED", "Phương thức không được hỗ trợ");
            default -> {
                if (status.is5xxServerError()) {
                    yield ErrorResponse.of(
                            value, "INTERNAL_ERROR", "Hệ thống gặp lỗi, vui lòng thử lại sau");
                }
                HttpStatus known = HttpStatus.resolve(value);
                String code = known == null ? "REQUEST_ERROR" : known.name();
                yield ErrorResponse.of(value, code, "Yêu cầu không được chấp nhận");
            }
        };
    }
}
