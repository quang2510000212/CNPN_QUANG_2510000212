package vn.library.loan;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.library.common.BusinessException;
import vn.library.common.ErrorResponse;

/** Nhận trả sách (FR-28, FR-29). */
@Service
class ReturnService {

    private final ReturnRepository returns;
    private final LoanItemQuery loanItems;
    private final LoanRulesRepository loanRules;

    ReturnService(
            ReturnRepository returns, LoanItemQuery loanItems, LoanRulesRepository loanRules) {
        this.returns = returns;
        this.loanItems = loanItems;
        this.loanRules = loanRules;
    }

    /** Phạt dự kiến tính theo quy định hiện tại, chưa ghi khoản phạt nào. */
    @Transactional(readOnly = true)
    public OpenLoanItemResponse findOpen(String barcode) {
        if (barcode == null || barcode.isBlank()) {
            throw missingBarcode();
        }
        ReturnRepository.OpenLoanItem open =
                returns.findOpenByBarcode(barcode.strip()).orElseThrow(ReturnService::noOpenLoan);
        LoanItemResponse item = loanItems.findByIds(List.of(open.loanItemId())).get(0);
        return new OpenLoanItemResponse(
                item,
                open.loanId(),
                open.reader(),
                item.overdueDays(),
                LateFee.of(item.overdueDays(), loanRules.current().finePerDay()));
    }

    private static BusinessException missingBarcode() {
        return new BusinessException(
                HttpStatus.BAD_REQUEST,
                "VALIDATION_ERROR",
                "Dữ liệu không hợp lệ",
                List.of(
                        new ErrorResponse.FieldDetail(
                                "barcode", "NotBlank", "Mã vạch không được để trống")));
    }

    private static BusinessException noOpenLoan() {
        return new BusinessException(
                HttpStatus.NOT_FOUND, "NOT_FOUND", "Không có lượt mượn đang mở cho mã vạch này");
    }
}
