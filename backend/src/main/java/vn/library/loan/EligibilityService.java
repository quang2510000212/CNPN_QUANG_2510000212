package vn.library.loan;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.library.common.BusinessException;
import vn.library.common.ErrorResponse;

/** Kiểm tra điều kiện mượn theo mã thẻ (FR-25). */
@Service
class EligibilityService {

    private final BorrowerQuery borrowers;
    private final BorrowRules borrowRules;
    private final LoanRulesRepository loanRules;

    EligibilityService(
            BorrowerQuery borrowers, BorrowRules borrowRules, LoanRulesRepository loanRules) {
        this.borrowers = borrowers;
        this.borrowRules = borrowRules;
        this.loanRules = loanRules;
    }

    @Transactional(readOnly = true)
    EligibilityResponse check(String cardNumber) {
        if (cardNumber == null || cardNumber.isBlank()) {
            String message = "Mã thẻ là bắt buộc";
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "VALIDATION_ERROR",
                    "Dữ liệu không hợp lệ",
                    List.of(new ErrorResponse.FieldDetail("cardNumber", "NotBlank", message)));
        }
        long readerId =
                borrowers
                        .findIdByCardNumber(cardNumber)
                        .orElseThrow(
                                () ->
                                        new BusinessException(
                                                HttpStatus.NOT_FOUND,
                                                "NOT_FOUND",
                                                "Không tìm thấy độc giả"));
        Borrower borrower = borrowers.get(readerId);
        LoanRules rules = loanRules.current();
        // Hỏi cho một cuốn: còn mượn được ít nhất một cuốn nữa hay không.
        List<BlockReason> reasons = borrowRules.borrowReasons(borrower, rules, 1);
        return new EligibilityResponse(
                new EligibilityResponse.Profile(
                        borrower.id(),
                        borrower.cardNumber(),
                        borrower.fullName(),
                        borrower.type(),
                        borrower.cardExpiryDate(),
                        borrower.status()),
                borrower.counts().openLoanCount(),
                borrowRules.maxBooks(borrower, rules),
                borrower.counts().unpaidFineCount(),
                reasons.isEmpty(),
                reasons.stream().map(BlockReason::toResponse).toList());
    }
}
