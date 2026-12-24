package vn.library.catalog;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.library.audit.AuditAction;
import vn.library.audit.AuditLogService;
import vn.library.common.ErrorResponse;

/** Thêm, sửa, xóa đầu sách (FR-12). */
@Service
public class BookService {

    private static final String ENTITY = "BOOK";
    private static final String DUPLICATE_ISBN = "ISBN đã tồn tại";

    private final BookRepository books;
    private final CopyRepository copies;
    private final CopyAvailability availability;
    private final BookQueryService queries;
    private final AuditLogService auditLog;

    BookService(
            BookRepository books,
            CopyRepository copies,
            CopyAvailability availability,
            BookQueryService queries,
            AuditLogService auditLog) {
        this.books = books;
        this.copies = copies;
        this.availability = availability;
        this.queries = queries;
        this.auditLog = auditLog;
    }

    @Transactional
    BookDetail create(BookRequest request) {
        NewBook book = prepare(request);
        long id;
        try {
            id = insertAll(List.of(book)).get(0);
        } catch (DuplicateKeyException e) {
            throw CatalogErrors.duplicate("isbn", DUPLICATE_ISBN);
        }
        auditLog.record(AuditAction.CREATE, ENTITY, String.valueOf(id), describe(book));
        return queries.detail(id).orElseThrow();
    }

    /**
     * Ghi các đầu sách cùng tác giả và bản sao bằng vài lệnh theo lô; trả mã sách theo thứ tự đầu
     * vào. ISBN và mã vạch trong lô phải khác nhau; trùng với dữ liệu có sẵn thì ném {@link
     * DuplicateKeyException}. Dùng chung cho thêm từng sách và import.
     */
    List<Long> insertAll(List<NewBook> newBooks) {
        List<Long> ids = books.insertBooks(newBooks);
        List<CopyRepository.CopyInsert> inserts = new ArrayList<>();
        for (int i = 0; i < newBooks.size(); i++) {
            for (NewBook.NewCopy copy : newBooks.get(i).copies()) {
                inserts.add(
                        new CopyRepository.CopyInsert(
                                ids.get(i), copy.barcode(), copy.shelfLocation()));
            }
        }
        availability.insertAvailable(inserts);
        return ids;
    }

    @Transactional
    BookDetail update(long id, BookRequest request) {
        NewBook book = prepare(request);
        if (!books.lock(id)) {
            throw CatalogErrors.notFound();
        }
        try {
            books.update(id, book);
        } catch (DuplicateKeyException e) {
            throw CatalogErrors.duplicate("isbn", DUPLICATE_ISBN);
        }
        auditLog.record(AuditAction.UPDATE, ENTITY, String.valueOf(id), describe(book));
        return queries.detail(id).orElseThrow();
    }

    /**
     * Xóa đầu sách cùng các bản sao của nó. Bản sao đang mượn hoặc đã đặt trước thì từ chối; lịch
     * sử mượn, đặt trước (Sprint 3, 4) được khóa ngoại chặn, nên vi phạm khóa ngoại cũng ra 409.
     */
    @Transactional
    void delete(long id) {
        if (!books.lock(id)) {
            throw CatalogErrors.notFound();
        }
        BookRow book = books.findRow(id).orElseThrow();
        List<CopyRow> bookCopies = copies.lockByBook(id);
        if (bookCopies.stream().anyMatch(copy -> copy.status().isHeldByLoanOrReservation())) {
            throw CatalogErrors.inUse(
                    "Không xóa được: còn bản sao đang được mượn hoặc đã được đặt trước");
        }
        try {
            copies.deleteByBook(id);
            books.delete(id);
        } catch (DataIntegrityViolationException e) {
            throw CatalogErrors.inUse("Không xóa được: sách đã có lịch sử mượn hoặc đặt trước");
        }
        auditLog.record(
                AuditAction.DELETE,
                ENTITY,
                String.valueOf(id),
                book.isbn() + " - " + book.title() + ", xóa kèm " + bookCopies.size() + " bản sao");
    }

    /**
     * Kiểm tra các mã tham chiếu và chuẩn hóa chữ. Quy tắc về chữ, giá nằm ở {@link BookRequest} và
     * đã được Spring kiểm tra trước khi tới đây.
     */
    private NewBook prepare(BookRequest request) {
        Set<Long> authorIds = new LinkedHashSet<>(request.authorIds());
        List<ErrorResponse.FieldDetail> missing = new ArrayList<>();
        requireExisting(
                CatalogKind.AUTHOR, authorIds, "authorIds", "Có tác giả không tồn tại", missing);
        requireExisting(
                CatalogKind.CATEGORY,
                Set.of(request.categoryId()),
                "categoryId",
                "Thể loại không tồn tại",
                missing);
        requireExisting(
                CatalogKind.PUBLISHER,
                Set.of(request.publisherId()),
                "publisherId",
                "Nhà xuất bản không tồn tại",
                missing);
        if (!missing.isEmpty()) {
            throw CatalogErrors.invalid(missing);
        }
        String description =
                request.description() == null || request.description().isBlank()
                        ? null
                        : request.description().strip();
        return new NewBook(
                request.isbn().strip(),
                request.title().strip(),
                request.categoryId(),
                request.publisherId(),
                request.publishYear(),
                description,
                request.price(),
                List.copyOf(authorIds),
                List.of());
    }

    private void requireExisting(
            CatalogKind kind,
            Set<Long> ids,
            String field,
            String message,
            List<ErrorResponse.FieldDetail> missing) {
        if (!books.existingIds(kind, ids).containsAll(ids)) {
            missing.add(new ErrorResponse.FieldDetail(field, "NOT_FOUND", message));
        }
    }

    private static String describe(NewBook book) {
        return book.isbn() + " - " + book.title();
    }
}
