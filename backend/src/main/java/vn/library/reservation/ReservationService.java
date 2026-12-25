package vn.library.reservation;

import java.time.Clock;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.library.audit.AuditAction;
import vn.library.audit.AuditLogService;
import vn.library.catalog.CopyCirculation;
import vn.library.common.BusinessException;
import vn.library.common.ErrorResponse;
import vn.library.common.PageResponse;
import vn.library.loan.BlockReason;
import vn.library.loan.BorrowRules;
import vn.library.loan.Borrower;
import vn.library.loan.BorrowerQuery;

/**
 * Độc giả tự đặt, hủy, xem đặt trước (FR-30). Độc giả luôn lấy từ tài khoản (NFR-05). Khóa độc giả
 * → đầu sách, rồi mới đọc trạng thái (NFR-10).
 */
@Service
class ReservationService {

    private static final String ENTITY = "RESERVATION";
    private static final String NO_PROFILE = "READER_PROFILE_REQUIRED";
    private static final String NO_PROFILE_MESSAGE = "Tài khoản không có hồ sơ độc giả";

    private final BorrowerQuery borrowers;
    private final BorrowRules borrowRules;
    private final CopyCirculation circulation;
    private final ReservationQueryService queries;
    private final AuditLogService auditLog;
    private final JdbcClient jdbc;
    private final Clock clock;

    ReservationService(
            BorrowerQuery borrowers,
            BorrowRules borrowRules,
            CopyCirculation circulation,
            ReservationQueryService queries,
            AuditLogService auditLog,
            JdbcClient jdbc,
            Clock clock) {
        this.borrowers = borrowers;
        this.borrowRules = borrowRules;
        this.circulation = circulation;
        this.queries = queries;
        this.auditLog = auditLog;
        this.jdbc = jdbc;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    PageResponse<ReservationResponse> mine(UUID account, Pageable page) {
        // Không gọi search khi thiếu độc giả: readerId null là không lọc.
        return borrowers
                .findIdByAccount(account)
                .map(readerId -> queries.search(readerId, null, page))
                .orElseGet(
                        () ->
                                PageResponse.of(
                                        List.of(), page.getPageNumber(), page.getPageSize(), 0));
    }

    @Transactional(readOnly = true)
    ReservationEligibility eligibility(UUID account, long bookId) {
        boolean exists =
                jdbc.sql("SELECT EXISTS (SELECT 1 FROM book WHERE id = ?)")
                        .param(bookId)
                        .query(Boolean.class)
                        .single();
        if (!exists) {
            throw noSuchBook();
        }
        Long readerId = borrowers.findIdByAccount(account).orElse(null);
        if (readerId == null) {
            return new ReservationEligibility(
                    false, List.of(new BlockReason.Response(NO_PROFILE, NO_PROFILE_MESSAGE)), null);
        }
        List<BlockReason> reasons = reasons(borrowers.get(readerId), bookId);
        return new ReservationEligibility(
                reasons.isEmpty(),
                reasons.stream().map(BlockReason::toResponse).toList(),
                queries.findActive(readerId, bookId).orElse(null));
    }

    @Transactional
    ReservationResponse reserve(UUID account, long bookId) {
        long readerId =
                borrowers.findIdByAccount(account).orElseThrow(ReservationService::noProfile);
        borrowers.lock(readerId);
        if (!circulation.lockBook(bookId)) {
            throw noSuchBook();
        }
        Borrower borrower = borrowers.get(readerId);
        List<BlockReason> reasons = reasons(borrower, bookId);
        if (!reasons.isEmpty()) {
            throw notAllowed(reasons);
        }
        // Giờ lấy sau khi đã giữ khóa đầu sách, nên thứ tự hàng đợi đúng bằng thứ tự ghi.
        long id =
                jdbc.sql(
                                "INSERT INTO reservation (reader_id, book_id, created_at)"
                                        + " VALUES (?, ?, ?) RETURNING id")
                        .params(readerId, bookId, clock.instant().atOffset(ZoneOffset.UTC))
                        .query(Long.class)
                        .single();
        ReservationResponse created = queries.get(id);
        audit(AuditAction.RESERVE, created, " đặt trước ");
        return created;
    }

    /** Hủy lượt đang giữ sách thì bản sao chuyển cho người kế tiếp. */
    @Transactional
    ReservationResponse cancel(UUID account, long id) {
        long readerId =
                borrowers.findIdByAccount(account).orElseThrow(ReservationService::notFound);
        // Người đặt và đầu sách của một lượt không đổi, nên đọc trước khi khóa là đủ.
        long bookId =
                jdbc.sql("SELECT book_id FROM reservation WHERE id = ? AND reader_id = ?")
                        .params(id, readerId)
                        .query(Long.class)
                        .optional()
                        .orElseThrow(ReservationService::notFound);
        borrowers.lock(readerId);
        circulation.lockBook(bookId);

        ReservationResponse current = queries.get(id);
        if (current.status() != ReservationStatus.WAITING
                && current.status() != ReservationStatus.READY) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "RESERVATION_NOT_ACTIVE",
                    "Đặt trước không còn hiệu lực");
        }
        List<Long> held =
                jdbc.sql("SELECT copy_id FROM reservation" + " WHERE id = ? AND status = 'READY'")
                        .param(id)
                        .query(Long.class)
                        .list();
        jdbc.sql("UPDATE reservation SET status = 'CANCELLED', updated_at = now() WHERE id = ?")
                .param(id)
                .update();
        circulation.release(bookId, held);
        ReservationResponse cancelled = queries.get(id);
        audit(AuditAction.CANCEL, cancelled, " hủy đặt trước ");
        return cancelled;
    }

    // Dùng chung cho eligibility và đặt trước, để hai nơi không bao giờ trả lời khác nhau.
    private List<BlockReason> reasons(Borrower borrower, long bookId) {
        boolean available =
                jdbc.sql(
                                "SELECT EXISTS (SELECT 1 FROM book_copy"
                                        + " WHERE book_id = ? AND status = 'AVAILABLE')")
                        .param(bookId)
                        .query(Boolean.class)
                        .single();
        boolean borrowing =
                jdbc.sql(
                                "SELECT EXISTS (SELECT 1 FROM loan_item li"
                                        + " JOIN loan l ON l.id = li.loan_id"
                                        + " JOIN book_copy c ON c.id = li.copy_id"
                                        + " WHERE l.reader_id = ? AND c.book_id = ?"
                                        + " AND li.returned_at IS NULL)")
                        .params(borrower.id(), bookId)
                        .query(Boolean.class)
                        .single();
        return borrowRules.reserveReasons(
                borrower,
                available,
                queries.findActive(borrower.id(), bookId).isPresent(),
                borrowing);
    }

    private void audit(AuditAction action, ReservationResponse reservation, String verb) {
        auditLog.record(
                action,
                ENTITY,
                String.valueOf(reservation.id()),
                "Thẻ " + reservation.reader().cardNumber() + verb + reservation.book().title());
    }

    private static BusinessException noProfile() {
        return new BusinessException(HttpStatus.BAD_REQUEST, NO_PROFILE, NO_PROFILE_MESSAGE);
    }

    private static BusinessException noSuchBook() {
        return new BusinessException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy sách");
    }

    // Đặt trước của người khác và không tồn tại trả lời giống hệt nhau (NFR-05).
    private static BusinessException notFound() {
        return new BusinessException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy đặt trước");
    }

    private static BusinessException notAllowed(List<BlockReason> reasons) {
        return new BusinessException(
                HttpStatus.BAD_REQUEST,
                "RESERVE_NOT_ALLOWED",
                "Không thể đặt trước",
                reasons.stream()
                        .map(
                                reason ->
                                        new ErrorResponse.FieldDetail(
                                                null, reason.name(), reason.message()))
                        .toList());
    }
}
