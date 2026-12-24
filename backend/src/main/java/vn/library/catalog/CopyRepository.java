package vn.library.catalog;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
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

    /** Bản sao mới luôn bắt đầu ở AVAILABLE. */
    long insert(long bookId, String barcode, String shelfLocation) {
        return jdbc.sql(
                        "INSERT INTO book_copy (book_id, barcode, shelf_location, status)"
                                + " VALUES (:bookId, :barcode, :shelf, 'AVAILABLE') RETURNING id")
                .param("bookId", bookId)
                .param("barcode", barcode)
                .param("shelf", shelfLocation)
                .query(Long.class)
                .single();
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
