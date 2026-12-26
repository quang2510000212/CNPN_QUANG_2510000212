package vn.library.catalog;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Truy vấn bảng bản sao. */
@Repository
class CopyRepository {

    private static final String COLUMNS = "id, book_id, barcode, shelf_location, status";

    private final JdbcClient jdbc;

    CopyRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Khóa mọi bản sao của một đầu sách, theo mã tăng dần (NFR-10). */
    List<CopyRow> lockByBook(long bookId) {
        return jdbc.sql(
                        "SELECT "
                                + COLUMNS
                                + " FROM book_copy WHERE book_id = :bookId ORDER BY id FOR UPDATE")
                .param("bookId", bookId)
                .query(CopyRepository::toRow)
                .list();
    }

    List<CopyRow> findByBook(long bookId) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM book_copy WHERE book_id = :bookId ORDER BY id")
                .param("bookId", bookId)
                .query(CopyRepository::toRow)
                .list();
    }

    Optional<CopyRow> findById(long id) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM book_copy WHERE id = :id")
                .param("id", id)
                .query(CopyRepository::toRow)
                .optional();
    }

    Optional<Long> findBookId(long id) {
        return jdbc.sql("SELECT book_id FROM book_copy WHERE id = :id")
                .param("id", id)
                .query(Long.class)
                .optional();
    }

    Optional<CopyRow> lockById(long id) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM book_copy WHERE id = :id FOR UPDATE")
                .param("id", id)
                .query(CopyRepository::toRow)
                .optional();
    }

    /** Dòng bản sao cần ghi. */
    record CopyInsert(long bookId, String barcode, String shelfLocation) {}

    /**
     * Ghi nhiều bản sao một lệnh, trạng thái AVAILABLE. Trả mã bản sao mới theo từng đầu sách. Mã
     * vạch trong lô phải khác nhau. Chỉ gọi qua {@link CopyAvailability}.
     */
    Map<Long, List<Long>> insertAll(List<CopyInsert> copies) {
        Map<Long, List<Long>> idsByBook = new HashMap<>();
        if (copies.isEmpty()) {
            return idsByBook;
        }
        jdbc.sql(
                        "INSERT INTO book_copy (book_id, barcode, shelf_location, status)"
                                + " SELECT book_id, barcode, shelf_location, 'AVAILABLE'"
                                + " FROM unnest(CAST(:bookIds AS bigint[]),"
                                + " CAST(:barcodes AS text[]), CAST(:shelves AS text[]))"
                                + " AS t(book_id, barcode, shelf_location)"
                                + " RETURNING id, book_id")
                .param("bookIds", copies.stream().map(CopyInsert::bookId).toArray(Long[]::new))
                .param("barcodes", copies.stream().map(CopyInsert::barcode).toArray(String[]::new))
                .param(
                        "shelves",
                        copies.stream().map(CopyInsert::shelfLocation).toArray(String[]::new))
                .query(
                        rs -> {
                            idsByBook
                                    .computeIfAbsent(
                                            rs.getLong("book_id"), key -> new ArrayList<>())
                                    .add(rs.getLong("id"));
                        });
        return idsByBook;
    }

    /** Mã vạch đã có trong CSDL, trong số các mã đưa vào. */
    Set<String> findExistingBarcodes(Collection<String> barcodes) {
        if (barcodes.isEmpty()) {
            return Set.of();
        }
        return Set.copyOf(
                jdbc.sql(
                                "SELECT barcode FROM book_copy"
                                        + " WHERE barcode = ANY(CAST(:barcodes AS text[]))")
                        .param("barcodes", barcodes.toArray(String[]::new))
                        .query(String.class)
                        .list());
    }

    void update(long id, String shelfLocation, CopyStatus status) {
        jdbc.sql(
                        "UPDATE book_copy SET shelf_location = :shelf, status = :status,"
                                + " updated_at = now() WHERE id = :id")
                .param("shelf", shelfLocation)
                .param("status", status.name())
                .param("id", id)
                .update();
    }

    void markReserved(Collection<Long> ids) {
        jdbc.sql(
                        "UPDATE book_copy SET status = 'RESERVED', updated_at = now()"
                                + " WHERE id = ANY(CAST(:ids AS bigint[]))")
                .param("ids", ids.toArray(Long[]::new))
                .update();
    }

    void delete(long id) {
        jdbc.sql("DELETE FROM book_copy WHERE id = :id").param("id", id).update();
    }

    void deleteByBook(long bookId) {
        jdbc.sql("DELETE FROM book_copy WHERE book_id = :bookId").param("bookId", bookId).update();
    }

    static CopyRow toRow(ResultSet rs, int row) throws SQLException {
        return new CopyRow(
                rs.getLong("id"),
                rs.getLong("book_id"),
                rs.getString("barcode"),
                rs.getString("shelf_location"),
                CopyStatus.valueOf(rs.getString("status")));
    }
}
