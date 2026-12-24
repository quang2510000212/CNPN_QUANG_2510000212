package vn.library.loan;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.util.List;

record ReturnRequest(
        @NotEmpty(message = "Chưa chọn sách để trả")
                List<@NotNull(message = "Dòng trả sách bị trống") @Valid Line> items) {

    record Line(
            @NotNull(message = "Thiếu lượt mượn") Long loanItemId,
            @NotNull(message = "Chưa chọn tình trạng sách") ReturnCondition condition) {}
}
