package vn.library.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;

import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.FileSystemResource;
import org.springframework.jdbc.datasource.init.ScriptUtils;

/**
 * NFR-07, FR-15: với 10.000 đầu sách (cùng script dùng để đo trên hệ thống thật), câu truy vấn tìm
 * kiếm phải dùng được chỉ mục GIN chứ không buộc quét toàn bảng.
 */
class BookSearchIndexTest extends CatalogTestSupport {

    @Autowired private DataSource dataSource;
    @Autowired private SearchText searchText;

    // Một chỉ mục viết sai biểu thức (không khớp fold_text(title)...) vẫn cho kết quả đúng nhưng
    // chậm dần theo số sách. Tắt quét toàn bảng để chứng minh chỉ mục dùng được cho từng nhánh.
    @Test
    void searchQueryCanUseTheTrigramIndexesWithTenThousandBooks() throws Exception {
        try (Connection connection = dataSource.getConnection()) {
            ScriptUtils.executeSqlScript(
                    connection, new FileSystemResource("scripts/seed-books.sql"));
        }
        assertThat(jdbc.queryForObject("SELECT count(*) FROM book", Integer.class))
                .isGreaterThanOrEqualTo(10_000);
        getJson("/api/books?q=dat rung phuong nam", null)
                .andExpect(jsonPath("$.items[?(@.title == 'Đất rừng phương Nam')]").isNotEmpty());

        BookFilter.Clause clause =
                new BookFilter("dat rung phuong nam", null, null, null, null, null, null)
                        .toClause(searchText.containsPattern("dat rung phuong nam"));
        String sql =
                "EXPLAIN SELECT b.id FROM book b"
                        + clause.where().replace(":q", "'" + clause.params().get("q") + "'");
        List<String> plan = new ArrayList<>();
        try (Connection connection = dataSource.getConnection();
                Statement statement = connection.createStatement()) {
            statement.execute("SET enable_seqscan = off");
            // Bảng tác giả nhỏ: không cho quét theo khóa chính để chỉ còn chỉ mục GIN (bitmap).
            statement.execute("SET enable_indexscan = off");
            try (ResultSet rows = statement.executeQuery(sql)) {
                while (rows.next()) {
                    plan.add(rows.getString(1));
                }
            }
        }

        assertThat(String.join("\n", plan))
                .contains("book_title_fold_idx", "book_isbn_fold_idx", "author_name_fold_idx")
                .doesNotContain("Seq Scan on book ", "Seq Scan on author ");
    }
}
