package vn.library.loan;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

/**
 * Tám quy định gửi lên (FSD mục 5). Trường số nguyên cũng nhận {@link BigDecimal}, để số thập phân
 * bị từ chối thay vì bị cắt ngầm. Chặn trên giữ cho phép tính ngày và tiền phạt không tràn.
 */
record LoanRulesRequest(
        @NotNull(message = "Số ngày mượn là bắt buộc")
                @DecimalMin(value = "1", message = "Số ngày mượn từ 1 đến 365")
                @DecimalMax(value = "365", message = "Số ngày mượn từ 1 đến 365")
                @Digits(integer = 9, fraction = 0, message = "Số ngày mượn phải là số nguyên")
                BigDecimal loanDays,
        @NotNull(message = "Số sách tối đa của sinh viên là bắt buộc")
                @DecimalMin(value = "1", message = "Số sách tối đa từ 1 đến 100")
                @DecimalMax(value = "100", message = "Số sách tối đa từ 1 đến 100")
                @Digits(integer = 9, fraction = 0, message = "Số sách tối đa phải là số nguyên")
                BigDecimal maxBooksStudent,
        @NotNull(message = "Số sách tối đa của giảng viên là bắt buộc")
                @DecimalMin(value = "1", message = "Số sách tối đa từ 1 đến 100")
                @DecimalMax(value = "100", message = "Số sách tối đa từ 1 đến 100")
                @Digits(integer = 9, fraction = 0, message = "Số sách tối đa phải là số nguyên")
                BigDecimal maxBooksLecturer,
        @NotNull(message = "Mức phạt mỗi ngày là bắt buộc")
                @DecimalMin(value = "0", message = "Mức phạt mỗi ngày từ 0 đến 1.000.000")
                @DecimalMax(value = "1000000", message = "Mức phạt mỗi ngày từ 0 đến 1.000.000")
                @Digits(integer = 9, fraction = 0, message = "Mức phạt mỗi ngày phải là số nguyên")
                BigDecimal finePerDay,
        @NotNull(message = "Tỷ lệ phạt hỏng là bắt buộc")
                @DecimalMin(value = "0", message = "Tỷ lệ phạt hỏng từ 0 đến 100")
                @DecimalMax(value = "100", message = "Tỷ lệ phạt hỏng từ 0 đến 100")
                @Digits(integer = 9, fraction = 3, message = "Tỷ lệ tối đa 3 chữ số thập phân")
                BigDecimal damageFineRate,
        @NotNull(message = "Tỷ lệ phạt mất là bắt buộc")
                @DecimalMin(value = "0", message = "Tỷ lệ phạt mất từ 0 đến 100")
                @DecimalMax(value = "100", message = "Tỷ lệ phạt mất từ 0 đến 100")
                @Digits(integer = 9, fraction = 3, message = "Tỷ lệ tối đa 3 chữ số thập phân")
                BigDecimal lostFineRate,
        @NotNull(message = "Số ngày giữ sách là bắt buộc")
                @DecimalMin(value = "1", message = "Số ngày giữ sách từ 1 đến 30")
                @DecimalMax(value = "30", message = "Số ngày giữ sách từ 1 đến 30")
                @Digits(integer = 9, fraction = 0, message = "Số ngày giữ sách phải là số nguyên")
                BigDecimal holdDays,
        @NotNull(message = "Số lần gia hạn là bắt buộc")
                @DecimalMin(value = "0", message = "Số lần gia hạn từ 0 đến 100")
                @DecimalMax(value = "100", message = "Số lần gia hạn từ 0 đến 100")
                @Digits(integer = 9, fraction = 0, message = "Số lần gia hạn phải là số nguyên")
                BigDecimal maxRenewals) {

    /** Chỉ gọi sau khi đã kiểm tra hợp lệ. */
    LoanRules toRules() {
        return new LoanRules(
                loanDays.intValueExact(),
                maxBooksStudent.intValueExact(),
                maxBooksLecturer.intValueExact(),
                finePerDay.longValueExact(),
                damageFineRate,
                lostFineRate,
                holdDays.intValueExact(),
                maxRenewals.intValueExact());
    }
}
