package vn.library.common;

import jakarta.servlet.RequestDispatcher;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.boot.web.servlet.error.ErrorController;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Lỗi xảy ra ngoài controller (trong filter, ví dụ không tải được khóa của Keycloak) không tới được
 * {@link GlobalExceptionHandler}; giữ cho chúng cùng một dạng JSON.
 */
@RestController
class FallbackErrorController implements ErrorController {

    @RequestMapping("${server.error.path:/error}")
    ResponseEntity<ErrorResponse> handle(HttpServletRequest request) {
        Object status = request.getAttribute(RequestDispatcher.ERROR_STATUS_CODE);
        ErrorResponse body =
                ErrorResponses.forStatus(
                        HttpStatusCode.valueOf(status instanceof Integer code ? code : 404));
        return ResponseEntity.status(body.status()).body(body);
    }
}
