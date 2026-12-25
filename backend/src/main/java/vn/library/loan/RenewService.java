package vn.library.loan;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.library.audit.AuditAction;
import vn.library.audit.AuditLogService;
import vn.library.catalog.CopyCirculation;
import vn.library.common.BusinessException;
import vn.library.common.ErrorResponse;
import vn.library.reservation.ReservationQueue;

/** Độc giả tự gia hạn lượt mượn của mình (FR-33). */
@Service
class RenewService {

    private final BorrowerQuery borrowers;
    private final BorrowRules borrowRules;
    private final LoanRulesRepository loanRules;
    private final LoanItemQuery loanItems;
    private final CopyCirculation circulation;
    private final ReservationQueue reservations;
    private final AuditLogService auditLog;
    private final JdbcClient jdbc;

    RenewService(
            BorrowerQuery borrowers,
            BorrowRules borrowRules,
            LoanRulesRepository loanRules,
            LoanItemQuery loanItems,
            CopyCirculation circulation,
            ReservationQueue reservations,
            AuditLogService auditLog,
            JdbcClient jdbc) {
        this.borrowers = borrowers;
        this.borrowRules = borrowRules;
        this.loanRules = loanRules;
        this.loanItems = loanItems;
        this.circulation = circulation;
        this.reservations = reservations;
        this.auditLog = auditLog;
        this.jdbc = jdbc;
    }

    /**
     * Khóa độc giả → đầu sách → lượt mượn, cùng thứ tự với trả sách (NFR-10); không đổi bản sao nên
     * không khóa bản sao. Khóa đầu sách để người khác không đặt trước chen vào giữa lúc kiểm tra và
     * lúc gia hạn. Đọc lại sau khi khóa: bấm hai lần hay đang trả sách đều thấy kết quả trước.
     */
    @Transactional
    LoanItemResponse renew(long loanItemId, UUID account) {
        long readerId = borrowers.findIdByAccount(account).orElseThrow(RenewService::notFound);
        long bookId = findOwnBook(loanItemId, readerId).orElseThrow(RenewService::notFound);
        borrowers.lock(readerId);
        circulation.lockBook(bookId);
        lockItem(loanItemId);

        LoanItemResponse item = find(loanItemId);
        LoanRules rules = loanRules.current();
        boolean hasWaiting = !reservations.booksWithWaiting(List.of(bookId)).isEmpty();
        List<BlockReason> reasons =
                borrowRules.renewReasons(borrowers.get(readerId), item, rules, hasWaiting);
        if (!reasons.isEmpty()) {
            throw notAllowed(reasons);
        }

        LocalDate dueDate = item.dueDate().plusDays(rules.loanDays());
        jdbc.sql(
                        "UPDATE loan_item SET due_date = ?, renewal_count = renewal_count + 1,"
                                + " updated_at = now() WHERE id = ?")
                .params(dueDate, loanItemId)
                .update();
        auditLog.record(
                AuditAction.RENEW,
                "LOAN_ITEM",
                String.valueOf(loanItemId),
                item.barcode() + ": hạn trả " + item.dueDate() + " → " + dueDate);
        return find(loanItemId);
    }

    // Người mượn và đầu sách của một lượt không đổi, nên đọc trước khi khóa là đủ.
    private Optional<Long> findOwnBook(long loanItemId, long readerId) {
        return jdbc.sql(
                        "SELECT c.book_id FROM loan_item li JOIN loan l ON l.id = li.loan_id"
                                + " JOIN book_copy c ON c.id = li.copy_id"
                                + " WHERE li.id = ? AND l.reader_id = ?")
                .params(loanItemId, readerId)
                .query(Long.class)
                .optional();
    }

    private void lockItem(long loanItemId) {
        jdbc.sql("SELECT id FROM loan_item WHERE id = ? FOR UPDATE")
                .param(loanItemId)
                .query(Long.class)
                .single();
    }

    private LoanItemResponse find(long loanItemId) {
        return loanItems.findByIds(List.of(loanItemId)).get(0);
    }

    // Lượt của người khác và lượt không tồn tại trả lời giống hệt nhau (NFR-05).
    private static BusinessException notFound() {
        return new BusinessException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy lượt mượn");
    }

    private static BusinessException notAllowed(List<BlockReason> reasons) {
        return new BusinessException(
                HttpStatus.BAD_REQUEST,
                "RENEW_NOT_ALLOWED",
                "Không thể gia hạn",
                reasons.stream()
                        .map(
                                reason ->
                                        new ErrorResponse.FieldDetail(
                                                null, reason.name(), reason.message()))
                        .toList());
    }
}
