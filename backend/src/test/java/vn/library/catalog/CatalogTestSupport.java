package vn.library.catalog;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import vn.library.RealTokenTest;

/** Dữ liệu danh mục và sách của test được dọn trước và sau mỗi test, vì CSDL dùng chung. */
abstract class CatalogTestSupport extends RealTokenTest {

    @Autowired protected JdbcTemplate jdbc;

    protected final String admin = sign(claims("ADMIN").claim("preferred_username", "admin01"));
    protected final String librarian = sign(claims("LIBRARIAN"));
    protected final String reader = sign(claims("READER"));

    @BeforeEach
    @AfterEach
    void removeCatalogData() {
        jdbc.update("DELETE FROM book_copy");
        jdbc.update("DELETE FROM book");
        jdbc.update("DELETE FROM category");
        jdbc.update("DELETE FROM author");
        jdbc.update("DELETE FROM publisher");
        jdbc.update("DELETE FROM audit_log");
    }

    protected ResultActions send(MockHttpServletRequestBuilder request, String token, Object body)
            throws Exception {
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(body.toString());
        }
        return mockMvc.perform(token == null ? request : withToken(request, token));
    }

    protected ResultActions getJson(String url, String token) throws Exception {
        return send(get(url), token, null);
    }

    protected ResultActions postJson(String url, String token, Object body) throws Exception {
        return send(post(url), token, body);
    }

    protected ResultActions putJson(String url, String token, Object body) throws Exception {
        return send(put(url), token, body);
    }

    protected ResultActions deleteJson(String url, String token) throws Exception {
        return send(delete(url), token, null);
    }

    protected long insertCatalogEntry(String table, String name) {
        return jdbc.queryForObject(
                "INSERT INTO " + table + " (name) VALUES (?) RETURNING id", Long.class, name);
    }

    /** Sách có sẵn một tác giả, thể loại, nhà xuất bản; trả mã sách. */
    protected long insertBook(String isbn, String title) {
        long categoryId = insertCatalogEntry("category", "Thể loại của " + isbn);
        long publisherId = insertCatalogEntry("publisher", "NXB của " + isbn);
        long authorId = insertCatalogEntry("author", "Tác giả của " + isbn);
        long bookId =
                jdbc.queryForObject(
                        "INSERT INTO book (isbn, title, category_id, publisher_id, publish_year,"
                                + " price) VALUES (?, ?, ?, ?, 2020, 50000) RETURNING id",
                        Long.class,
                        isbn,
                        title,
                        categoryId,
                        publisherId);
        jdbc.update("INSERT INTO book_author VALUES (?, ?)", bookId, authorId);
        return bookId;
    }

    protected long insertCopy(long bookId, String barcode, String status) {
        return jdbc.queryForObject(
                "INSERT INTO book_copy (book_id, barcode, status) VALUES (?, ?, ?) RETURNING id",
                Long.class,
                bookId,
                barcode,
                status);
    }

    protected List<Map<String, Object>> auditEntries() {
        return jdbc.queryForList(
                "SELECT username, action, entity_type, entity_id, detail FROM audit_log"
                        + " ORDER BY id");
    }
}
