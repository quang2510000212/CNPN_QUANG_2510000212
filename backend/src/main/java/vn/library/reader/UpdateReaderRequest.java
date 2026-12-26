package vn.library.reader;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Hạn thẻ không sửa ở đây, chỉ đổi qua gia hạn. */
record UpdateReaderRequest(
        @ValidFullName String fullName,
        @NotBlank(message = "Email là bắt buộc")
                @Email(message = "Email không hợp lệ")
                @Size(max = ReaderLimits.EMAIL, message = "Email tối đa 255 ký tự")
                String email,
        @ValidPhone String phone,
        @NotNull(message = "Loại độc giả là bắt buộc") ReaderType type) {}
