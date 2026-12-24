package vn.library.catalog;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import vn.library.audit.AuditAction;
import vn.library.audit.AuditLogService;
import vn.library.common.BusinessException;

/** Ảnh bìa của đầu sách (FR-13). */
@Service
class BookCoverService {

    private static final String ENTITY = "BOOK_COVER";
    private static final long MAX_BYTES = 2L * 1024 * 1024;

    private final JdbcClient jdbc;
    private final BookRepository books;
    private final AuditLogService auditLog;

    BookCoverService(JdbcClient jdbc, BookRepository books, AuditLogService auditLog) {
        this.jdbc = jdbc;
        this.books = books;
        this.auditLog = auditLog;
    }

    @Transactional
    void save(long bookId, MultipartFile file) {
        if (!books.lock(bookId)) {
            throw CatalogErrors.notFound();
        }
        byte[] data = readAndCheckSize(file);
        String contentType =
                ImageType.detect(data)
                        .orElseThrow(
                                () ->
                                        BusinessException.invalidFile(
                                                "Ảnh bìa phải là JPG hoặc PNG"));
        boolean inserted =
                jdbc.sql(
                                "INSERT INTO book_cover (book_id, content_type, data)"
                                        + " VALUES (:bookId, :contentType, :data)"
                                        + " ON CONFLICT (book_id) DO UPDATE SET"
                                        + " content_type = EXCLUDED.content_type,"
                                        + " data = EXCLUDED.data,"
                                        + " version = book_cover.version + 1, updated_at = now()"
                                        + " RETURNING (xmax = 0)")
                        .param("bookId", bookId)
                        .param("contentType", contentType)
                        .param("data", data)
                        .query(Boolean.class)
                        .single();
        auditLog.record(
                inserted ? AuditAction.CREATE : AuditAction.UPDATE,
                ENTITY,
                String.valueOf(bookId),
                contentType + ", " + data.length + " byte");
    }

    Optional<CoverImage> find(long bookId) {
        return jdbc.sql("SELECT content_type, data FROM book_cover WHERE book_id = :bookId")
                .param("bookId", bookId)
                .query(
                        (rs, row) ->
                                new CoverImage(rs.getString("content_type"), rs.getBytes("data")))
                .optional();
    }

    private static byte[] readAndCheckSize(MultipartFile file) {
        if (file.isEmpty()) {
            throw BusinessException.invalidFile("File ảnh trống");
        }
        if (file.getSize() > MAX_BYTES) {
            throw BusinessException.invalidFile("Ảnh bìa tối đa 2 MB");
        }
        try {
            return file.getBytes();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
