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

    /** File tải lên không dùng được (sai loại, quá lớn, hỏng, thiếu): 400 gắn vào trường file. */
    public static BusinessException invalidFile(String message) {
        return new BusinessException(
                HttpStatus.BAD_REQUEST,
                "INVALID_FILE",
                message,
                List.of(new ErrorResponse.FieldDetail("file", "INVALID_FILE", message)));
    }

    public ErrorResponse toResponse() {
        return new ErrorResponse(status.value(), code, getMessage(), errors);
    }
}
