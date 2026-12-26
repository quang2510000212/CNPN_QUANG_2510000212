package vn.library.loan;

import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.library.audit.AuditAction;
import vn.library.audit.AuditLogService;
import vn.library.catalog.CirculationCopy;
import vn.library.catalog.CopyCirculation;
import vn.library.catalog.CopyStatus;
import vn.library.common.BusinessException;
import vn.library.common.ErrorResponse;
import vn.library.reader.ReaderRef;
import vn.library.reservation.ReservationQueue;

/** Lập phiếu mượn (FR-26). Khóa độc giả → đầu sách → bản sao (NFR-10). */
@Service
class BorrowService {

    private static final String COPY_NOT_AVAILABLE = "COPY_NOT_AVAILABLE";

    private final BorrowerQuery borrowers;
    private final BorrowRules borrowRules;
    private final LoanRulesRepository loanRules;
    private final CopyCirculation copies;
    private final LoanItemQuery loanItems;
    private final ReservationQueue reservations;
    private final AuditLogService auditLog;
    private final JdbcClient jdbc;
    private final Clock clock;

    BorrowService(
            BorrowerQuery borrowers,
            BorrowRules borrowRules,
            LoanRulesRepository loanRules,
            CopyCirculation copies,
            LoanItemQuery loanItems,
            ReservationQueue reservations,
            AuditLogService auditLog,
            JdbcClient jdbc,
            Clock clock) {
        this.borrowers = borrowers;
        this.borrowRules = borrowRules;
        this.loanRules = loanRules;
        this.copies = copies;
        this.loanItems = loanItems;
        this.reservations = reservations;
        this.auditLog = auditLog;
        this.jdbc = jdbc;
        this.clock = clock;
    }

    /** Một dòng lỗi thì không ghi gì: mọi lỗi đều hủy cả giao dịch. */
    @Transactional
    LoanResponse borrow(CreateLoanRequest request, String librarian) {
        List<String> barcodes = request.barcodes().stream().map(String::strip).toList();
        rejectRepeated(barcodes);
        long readerId =
                borrowers
                        .findIdByCardNumber(request.cardNumber())
                        .orElseThrow(BorrowerQuery::notFound);
        borrowers.lock(readerId);
        Borrower borrower = borrowers.get(readerId);
        LoanRules rules = loanRules.current();
        rejectIneligible(borrowRules.borrowReasons(borrower, rules, barcodes.size()));
        List<CirculationCopy> wanted = lockAvailable(barcodes, readerId);

        LocalDate today = LocalDate.now(clock);
        LocalDate dueDate = today.plusDays(rules.loanDays());
        long loanId = insertLoan(readerId, today, librarian);
        for (int i = 0; i < wanted.size(); i++) {
            insertItem(loanId, wanted.get(i), dueDate, i);
        }
        markBorrowed(readerId, wanted);
        auditLog.record(
                AuditAction.BORROW,
                "LOAN",
                String.valueOf(loanId),
                "Thẻ "
                        + borrower.cardNumber()
                        + " mượn "
                        + String.join(", ", barcodes)
                        + "; hạn trả "
                        + dueDate);
        return new LoanResponse(
                loanId,
                new ReaderRef(readerId, borrower.cardNumber(), borrower.fullName()),
                today,
                librarian,
                LoanStatus.OPEN,
                false,
                loanItems.findByLoan(loanId));
    }

    // Khác hoa thường vẫn là quét trùng một cuốn.
    private static void rejectRepeated(List<String> barcodes) {
        Set<String> seen = new HashSet<>();
        List<ErrorResponse.FieldDetail> errors = new ArrayList<>();
        for (int i = 0; i < barcodes.size(); i++) {
            if (!seen.add(barcodes.get(i).toUpperCase(Locale.ROOT))) {
                errors.add(detail(i, "DUPLICATE", "Mã vạch " + barcodes.get(i) + " bị trùng"));
            }
        }
        if (!errors.isEmpty()) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Dữ liệu không hợp lệ", errors);
        }
    }

    private static void rejectIneligible(List<BlockReason> reasons) {
        if (reasons.isEmpty()) {
            return;
        }
        throw new BusinessException(
                HttpStatus.BAD_REQUEST,
                "BORROW_NOT_ALLOWED",
                "Độc giả không đủ điều kiện mượn",
                reasons.stream()
                        .map(
                                reason ->
                                        new ErrorResponse.FieldDetail(
                                                null, reason.name(), reason.message()))
                        .toList());
    }

    /** Hoàn tất đặt trước của độc giả cho các đầu sách vừa mượn (FR-26). */
    private void markBorrowed(long readerId, List<CirculationCopy> borrowed) {
        Set<Long> copyIds = borrowed.stream().map(CirculationCopy::id).collect(Collectors.toSet());
        copies.markBorrowed(copyIds);
        Set<Long> bookIds =
                borrowed.stream().map(CirculationCopy::bookId).collect(Collectors.toSet());
        for (ReservationQueue.Fulfilled hold : reservations.fulfil(readerId, bookIds)) {
            // Bản đang giữ nằm trong chính phiếu này thì đã cho mượn, không chuyển cho ai.
            if (!copyIds.contains(hold.copyId())) {
                copies.release(hold.bookId(), List.of(hold.copyId()));
            }
        }
    }

    /**
     * Trả các bản sao theo đúng thứ tự mã vạch gửi lên. Mượn được bản đang sẵn sàng và bản đang giữ
     * cho chính độc giả này.
     */
    private List<CirculationCopy> lockAvailable(List<String> barcodes, long readerId) {
        Map<String, CirculationCopy> found =
                copies.lockByBarcodes(barcodes).stream()
                        .collect(Collectors.toMap(CirculationCopy::barcode, Function.identity()));
        // Đọc sau khi đã khóa đầu sách: lượt giữ vừa bị hủy hay hết hạn thì không còn ở đây.
        Set<Long> held = reservations.copiesHeldFor(readerId);
        List<CirculationCopy> wanted = new ArrayList<>();
        List<ErrorResponse.FieldDetail> errors = new ArrayList<>();
        for (int i = 0; i < barcodes.size(); i++) {
            String barcode = barcodes.get(i);
            CirculationCopy copy = found.get(barcode);
            if (copy == null) {
                errors.add(detail(i, COPY_NOT_AVAILABLE, "Không có bản sao mã " + barcode));
            } else if (copy.status() != CopyStatus.AVAILABLE
                    && !(copy.status() == CopyStatus.RESERVED && held.contains(copy.id()))) {
                errors.add(notAvailable(i, barcode));
            } else {
                wanted.add(copy);
            }
        }
        if (!errors.isEmpty()) {
            throw copiesRejected(errors);
        }
        return wanted;
    }

    private long insertLoan(long readerId, LocalDate today, String librarian) {
        return jdbc.sql(
                        "INSERT INTO loan (reader_id, borrowed_date, created_by)"
                                + " VALUES (?, ?, ?) RETURNING id")
                .params(readerId, today, librarian)
                .query(Long.class)
                .single();
    }

    private void insertItem(long loanId, CirculationCopy copy, LocalDate dueDate, int index) {
        try {
            jdbc.sql("INSERT INTO loan_item (loan_id, copy_id, due_date) VALUES (?, ?, ?)")
                    .params(loanId, copy.id(), dueDate)
                    .update();
        } catch (DuplicateKeyException e) {
            // Bản sao còn lượt mượn mở dù trạng thái là sẵn sàng: chỉ mục duy nhất chặn lại.
            throw copiesRejected(List.of(notAvailable(index, copy.barcode())));
        }
    }

    private static ErrorResponse.FieldDetail notAvailable(int index, String barcode) {
        return detail(index, COPY_NOT_AVAILABLE, "Bản sao " + barcode + " không sẵn sàng");
    }

    private static ErrorResponse.FieldDetail detail(int index, String code, String message) {
        return new ErrorResponse.FieldDetail("barcodes[" + index + "]", code, message);
    }

    private static BusinessException copiesRejected(List<ErrorResponse.FieldDetail> errors) {
        return new BusinessException(
                HttpStatus.BAD_REQUEST, COPY_NOT_AVAILABLE, "Có bản sao không mượn được", errors);
    }
}
