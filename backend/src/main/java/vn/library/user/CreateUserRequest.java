package vn.library.user;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

record CreateUserRequest(
        @NotBlank(message = "Tên đăng nhập là bắt buộc")
                @Size(min = 3, max = 100, message = "Tên đăng nhập từ 3 đến 100 ký tự")
                @Pattern(
                        regexp = "^[A-Za-z0-9._@-]*$",
                        message = "Tên đăng nhập chỉ gồm chữ, số và . _ @ -")
                String username,
        @NotBlank(message = "Email là bắt buộc")
                @Email(message = "Email không hợp lệ")
                @Size(max = 255, message = "Email tối đa 255 ký tự")
                String email,
        @NotBlank(message = "Tên là bắt buộc") @Size(max = 255, message = "Tên tối đa 255 ký tự")
                String firstName,
        @NotBlank(message = "Họ là bắt buộc") @Size(max = 255, message = "Họ tối đa 255 ký tự")
                String lastName,
        @NotBlank(message = "Mật khẩu tạm là bắt buộc")
                @Size(min = 8, max = 128, message = "Mật khẩu tạm từ 8 đến 128 ký tự")
                String temporaryPassword,
        @NotEmpty(message = "Chọn ít nhất một vai trò")
                List<@NotBlank(message = "Tên vai trò không được trống") String> roles) {}
