package vn.library.common;

import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.MessageSourceResolvable;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(BusinessException.class)
    ResponseEntity<ErrorResponse> handleBusiness(BusinessException exception) {
        ErrorResponse body = exception.toResponse();
        return ResponseEntity.status(body.status()).body(body);
    }

    // Để Spring Security tự trả 401/403, nếu không handler 500 bên dưới sẽ nuốt mất.
    @ExceptionHandler({AccessDeniedException.class, AuthenticationException.class})
    void rethrowSecurity(RuntimeException exception) {
        throw exception;
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<ErrorResponse> handleUnexpected(Exception exception) {
        log.error("Lỗi không lường trước", exception);
        ErrorResponse body = ErrorResponses.forStatus(HttpStatus.INTERNAL_SERVER_ERROR);
        return ResponseEntity.status(body.status()).body(body);
    }

    // Quá giới hạn multipart của máy chủ: vẫn là lỗi file của người dùng (400), không phải 413.
    @Override
    protected ResponseEntity<Object> handleMaxUploadSizeExceededException(
            MaxUploadSizeExceededException exception,
            HttpHeaders headers,
            HttpStatusCode status,
            WebRequest request) {
        return invalidFile("File quá lớn, tối đa 5 MB", headers);
    }

    // Yêu cầu không phải multipart hoặc không đọc được phần file.
    @ExceptionHandler(MultipartException.class)
    ResponseEntity<Object> handleMultipart(MultipartException exception) {
        return invalidFile("File tải lên không hợp lệ", new HttpHeaders());
    }

    @Override
    protected ResponseEntity<Object> handleMissingServletRequestPart(
            MissingServletRequestPartException exception,
            HttpHeaders headers,
            HttpStatusCode status,
            WebRequest request) {
        return invalidFile("Thiếu file tải lên", headers);
    }

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException exception,
            HttpHeaders headers,
            HttpStatusCode status,
            WebRequest request) {
        List<ErrorResponse.FieldDetail> errors =
                exception.getBindingResult().getAllErrors().stream()
                        .map(
                                error ->
                                        new ErrorResponse.FieldDetail(
                                                error instanceof FieldError field
                                                        ? field.getField()
                                                        : null,
                                                error.getCode(),
                                                error.getDefaultMessage()))
                        .toList();
        return validationError(errors, headers);
    }

    @Override
    protected ResponseEntity<Object> handleHandlerMethodValidationException(
            HandlerMethodValidationException exception,
            HttpHeaders headers,
            HttpStatusCode status,
            WebRequest request) {
        if (status.is5xxServerError()) {
            return handleExceptionInternal(exception, null, headers, status, request);
        }
        List<ErrorResponse.FieldDetail> errors =
                exception.getParameterValidationResults().stream()
                        .flatMap(
                                result ->
                                        result.getResolvableErrors().stream()
                                                .map(
                                                        error ->
                                                                detail(
                                                                        result.getMethodParameter()
                                                                                .getParameterName(),
                                                                        error)))
                        .toList();
        return validationError(errors, headers);
    }

    /** Mọi lỗi MVC chuẩn (JSON hỏng, sai kiểu, 404, 405...) đi qua đây. */
    @Override
    protected ResponseEntity<Object> handleExceptionInternal(
            Exception exception,
            Object body,
            HttpHeaders headers,
            HttpStatusCode status,
            WebRequest request) {
        if (status.is5xxServerError()) {
            log.error("Lỗi khi xử lý yêu cầu", exception);
        }
        return ResponseEntity.status(status)
                .headers(headers)
                .body(ErrorResponses.forStatus(status));
    }

    private static ErrorResponse.FieldDetail detail(String field, MessageSourceResolvable error) {
        String[] codes = error.getCodes();
        String code = codes == null || codes.length == 0 ? null : codes[codes.length - 1];
        return new ErrorResponse.FieldDetail(field, code, error.getDefaultMessage());
    }

    private static ResponseEntity<Object> invalidFile(String message, HttpHeaders headers) {
        return ResponseEntity.badRequest()
                .headers(headers)
                .body(BusinessException.invalidFile(message).toResponse());
    }

    private static ResponseEntity<Object> validationError(
            List<ErrorResponse.FieldDetail> errors, HttpHeaders headers) {
        ErrorResponse base = ErrorResponses.forStatus(HttpStatus.BAD_REQUEST);
        return ResponseEntity.badRequest()
                .headers(headers)
                .body(new ErrorResponse(base.status(), base.code(), base.message(), errors));
    }
}
