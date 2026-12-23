package vn.library.common;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Chỉ phục vụ test dạng lỗi chung. */
@RestController
class ErrorFormatController {

    record Input(@NotBlank String name) {}

    @PostMapping("/test/validate")
    void validate(@Valid @RequestBody Input input) {}

    @GetMapping("/test/number")
    void number(@RequestParam @Min(0) int page) {}

    @GetMapping("/test/protected")
    @PreAuthorize("hasAuthority('LOAN_CREATE')")
    void protectedByPermission() {}

    @GetMapping("/test/business")
    void business() {
        throw new BusinessException(
                HttpStatus.CONFLICT,
                "CONFLICT",
                "Dữ liệu đã tồn tại",
                List.of(new ErrorResponse.FieldDetail("name", "DUPLICATE", "Tên đã tồn tại")));
    }

    @GetMapping("/test/crash")
    void crash() {
        throw new IllegalStateException("mật khẩu CSDL là bí mật");
    }
}
