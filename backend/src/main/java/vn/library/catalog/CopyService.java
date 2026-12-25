package vn.library.catalog;

import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.library.audit.AuditAction;
import vn.library.audit.AuditLogService;
import vn.library.common.BusinessException;
import vn.library.common.ErrorResponse;

/** Bản sao của đầu sách (FR-14). Khóa theo thứ tự đầu sách → bản sao (NFR-10). */
@Service
class CopyService {

    private static final String ENTITY = "BOOK_COPY";

    private final CopyRepository copies;
    private final BookRepository books;
    private final CopyAvailability availability;
    private final AuditLogService auditLog;

    CopyService(
            CopyRepository copies,
            BookRepository books,
            CopyAvailability availability,
            AuditLogService auditLog) {
        this.copies = copies;
        this.books = books;
        this.availability = availability;
        this.auditLog = auditLog;
    }

    List<CopyResponse> list(long bookId) {
        if (books.findRow(bookId).isEmpty()) {
            throw CatalogErrors.notFound();
        }
        return copies.findByBook(bookId).stream().map(CopyResponse::of).toList();
    }

    @Transactional
    CopyResponse add(long bookId, CreateCopyRequest request) {
        if (!books.lock(bookId)) {
            throw CatalogErrors.notFound();
        }
        String barcode = request.barcode().strip();
        long id;
        try {
            id =
                    availability
                            .insertAvailable(
                                    List.of(
                                            new CopyRepository.CopyInsert(
                                                    bookId,
                                                    barcode,
                                                    blankToNull(request.shelfLocation()))))
                            .get(bookId)
                            .get(0);
        } catch (DuplicateKeyException e) {
            throw CatalogErrors.duplicate("barcode", "Mã vạch đã tồn tại");
        }
        auditLog.record(AuditAction.CREATE, ENTITY, String.valueOf(id), barcode);
        return CopyResponse.of(copies.findById(id).orElseThrow());
    }

    @Transactional
    CopyResponse update(long id, UpdateCopyRequest request) {
        CopyRow current = lockCopy(id);
        CopyStatus from = current.status();
        CopyStatus to = request.status();
        // Đọc trạng thái sau khi đã khóa dòng, nên không đè lên một lần mượn vừa xong.
        if (from != to && (from.isHeldByLoanOrReservation() || to.isHeldByLoanOrReservation())) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "COPY_STATUS_NOT_EDITABLE",
                    "Không đổi tay trạng thái sang hoặc khỏi Đang mượn, Đã đặt trước",
                    List.of(
                            new ErrorResponse.FieldDetail(
                                    "status",
                                    "COPY_STATUS_NOT_EDITABLE",
                                    "Trạng thái này do mượn, trả và đặt trước quyết định")));
        }
        copies.update(id, blankToNull(request.shelfLocation()), to);
        if (to == CopyStatus.AVAILABLE && from != CopyStatus.AVAILABLE) {
            availability.becameAvailable(current.bookId(), List.of(id));
        }
        // Đọc lại: chuyển về sẵn sàng mà có người chờ thì trạng thái thật là RESERVED (FR-31).
        CopyRow updated = copies.findById(id).orElseThrow();
        auditLog.record(
                AuditAction.UPDATE,
                ENTITY,
                String.valueOf(id),
                current.barcode() + ": " + from + " → " + updated.status());
        return CopyResponse.of(updated);
    }

    @Transactional
    void delete(long id) {
        CopyRow current = lockCopy(id);
        if (current.status().isHeldByLoanOrReservation()) {
            throw CatalogErrors.inUse(
                    "Không xóa được: bản sao đang được mượn hoặc đã được đặt trước");
        }
        try {
            copies.delete(id);
        } catch (DataIntegrityViolationException e) {
            throw CatalogErrors.inUse("Không xóa được: bản sao đã có lịch sử mượn hoặc đặt trước");
        }
        auditLog.record(AuditAction.DELETE, ENTITY, String.valueOf(id), current.barcode());
    }

    /** Khóa đầu sách rồi bản sao của nó; 404 nếu bản sao không còn. */
    private CopyRow lockCopy(long id) {
        long bookId = copies.findBookId(id).orElseThrow(CatalogErrors::notFound);
        books.lock(bookId);
        return copies.lockById(id).orElseThrow(CatalogErrors::notFound);
    }

    private static String blankToNull(String text) {
        return text == null || text.isBlank() ? null : text.strip();
    }
}
