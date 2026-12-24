package vn.library.user;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Tên đăng nhập không sửa được. */
record UpdateUserRequest(
        @NotBlank(message = "Email là bắt buộc")
                @Email(message = "Email không hợp lệ")
                @Size(max = 255, message = "Email tối đa 255 ký tự")
                String email,
        @NotBlank(message = "Tên là bắt buộc") @Size(max = 255, message = "Tên tối đa 255 ký tự")
                String firstName,
        @NotBlank(message = "Họ là bắt buộc") @Size(max = 255, message = "Họ tối đa 255 ký tự")
                String lastName) {}
