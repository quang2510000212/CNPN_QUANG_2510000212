package vn.library.reader;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

record ExtendCardRequest(
        @NotNull(message = "Số tháng là bắt buộc")
                @Min(value = 1, message = "Gia hạn từ 1 đến 48 tháng")
                @Max(value = 48, message = "Gia hạn từ 1 đến 48 tháng")
                Integer months) {}
