package vn.library.loan;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;

record CreateLoanRequest(
        @NotBlank(message = "Mã thẻ là bắt buộc") String cardNumber,
        @NotEmpty(message = "Phiếu mượn cần ít nhất một mã vạch")
                @Size(max = 100, message = "Một phiếu tối đa 100 cuốn")
                List<@NotBlank(message = "Mã vạch không được trống") String> barcodes) {}
