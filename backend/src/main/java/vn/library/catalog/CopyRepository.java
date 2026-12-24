package vn.library.catalog;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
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
