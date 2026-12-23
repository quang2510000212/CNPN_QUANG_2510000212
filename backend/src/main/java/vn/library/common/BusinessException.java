package vn.library.common;

import java.util.List;
import org.springframework.http.HttpStatus;

/** Lỗi nghiệp vụ. {@code message} là tiếng Việt, giao diện hiển thị nguyên văn. */
public class BusinessException extends RuntimeException {

    private final HttpStatus status;
    private final String code;
    private final transient List<ErrorResponse.FieldDetail> errors;

    public BusinessException(HttpStatus status, String code, String message) {
        this(status, code, message, List.of());
    }

    public BusinessException(
            HttpStatus status,
            String code,
            String message,
            List<ErrorResponse.FieldDetail> errors) {
        super(message);
        this.status = status;
        this.code = code;
        this.errors = List.copyOf(errors);
    }

    public ErrorResponse toResponse() {
        return new ErrorResponse(status.value(), code, getMessage(), errors);
    }
}
