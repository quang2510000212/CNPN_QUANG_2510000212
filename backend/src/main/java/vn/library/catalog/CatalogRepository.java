package vn.library.catalog;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Truy vấn chung cho ba danh mục; tên bảng lấy từ {@link CatalogKind}, không từ yêu cầu. */
@Repository
class CatalogRepository {

    private static final Map<String, String> SORT_COLUMNS = Map.of("name", "name", "id", "id");

    private final JdbcClient jdbc;

    CatalogRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    List<CatalogEntryResponse> find(CatalogKind kind, String pattern, Pageable page) {
        return jdbc.sql(
                        "SELECT id, name, description FROM "
                                + kind.table()
                                + " WHERE fold_text(name) LIKE :pattern ESCAPE '\\'"
                                + " ORDER BY "
                                + SqlOrder.of(page.getSort(), SORT_COLUMNS)
                                + " LIMIT :limit OFFSET :offset")
                .param("pattern", pattern)
                .param("limit", page.getPageSize())
                .param("offset", page.getOffset())
                .query(CatalogRepository::toEntry)
                .list();
    }

    long count(CatalogKind kind, String pattern) {
        return jdbc.sql(
                        "SELECT count(*) FROM "
                                + kind.table()
                                + " WHERE fold_text(name) LIKE :pattern ESCAPE '\\'")
                .param("pattern", pattern)
                .query(Long.class)
                .single();
    }

    Optional<CatalogEntryResponse> findById(CatalogKind kind, long id) {
        return jdbc.sql("SELECT id, name, description FROM " + kind.table() + " WHERE id = :id")
                .param("id", id)
                .query(CatalogRepository::toEntry)
                .optional();
    }

    long insert(CatalogKind kind, String name, String description) {
        return jdbc.sql(
                        "INSERT INTO "
                                + kind.table()
                                + " (name, description) VALUES (:name, :description) RETURNING id")
                .param("name", name)
                .param("description", description)
                .query(Long.class)
                .single();
    }

    boolean update(CatalogKind kind, long id, String name, String description) {
        return jdbc.sql(
                                "UPDATE "
                                        + kind.table()
                                        + " SET name = :name, description = :description,"
                                        + " updated_at = now() WHERE id = :id")
                        .param("name", name)
                        .param("description", description)
                        .param("id", id)
                        .update()
                > 0;
    }

    boolean delete(CatalogKind kind, long id) {
        return jdbc.sql("DELETE FROM " + kind.table() + " WHERE id = :id").param("id", id).update()
                > 0;
    }

    private static CatalogEntryResponse toEntry(ResultSet rs, int row) throws SQLException {
        return new CatalogEntryResponse(
                rs.getLong("id"), rs.getString("name"), rs.getString("description"));
    }
}
