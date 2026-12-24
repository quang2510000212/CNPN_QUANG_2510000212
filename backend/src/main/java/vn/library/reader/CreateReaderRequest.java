package vn.library.reader;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

record CreateReaderRequest(
        @NotBlank(message = "Họ tên là bắt buộc")
                @Size(max = ReaderLimits.FULL_NAME, message = "Họ tên tối đa 255 ký tự")
                String fullName,
        @NotBlank(message = "Email là bắt buộc")
                @Email(message = "Email không hợp lệ")
                @Size(max = ReaderLimits.EMAIL, message = "Email tối đa 255 ký tự")
                String email,
        @Size(max = ReaderLimits.PHONE, message = "Số điện thoại tối đa 20 ký tự") String phone,
        @NotNull(message = "Loại độc giả là bắt buộc") ReaderType type,
        @NotNull(message = "Hạn thẻ là bắt buộc") LocalDate cardExpiryDate) {}
