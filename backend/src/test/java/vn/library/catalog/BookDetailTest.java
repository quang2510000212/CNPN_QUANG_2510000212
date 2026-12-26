package vn.library.catalog;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** FR-16: chi tiết sách và sách tương tự, công khai. */
class BookDetailTest extends CatalogTestSupport {

    private static final Instant NOW = Instant.now().truncatedTo(ChronoUnit.SECONDS);

    private long fiction;
    private long science;
    private long publisher;
    private long authorA;
    private long authorB;

    @BeforeEach
    void createReferences() {
        fiction = insertCatalogEntry("category", "Văn học");
        science = insertCatalogEntry("category", "Khoa học");
        publisher = insertCatalogEntry("publisher", "Kim Đồng");
        authorA = insertCatalogEntry("author", "Tác giả A");
        authorB = insertCatalogEntry("author", "Tác giả B");
    }

    private long book(String isbn, long categoryId, int ageDays, long... authorIds) {
        long id =
                jdbc.queryForObject(
                        "INSERT INTO book (isbn, title, category_id, publisher_id, publish_year,"
                                + " price, description, created_at)"
                                + " VALUES (?, ?, ?, ?, 2001, 70000, 'Mô tả dài', ?) RETURNING id",
                        Long.class,
                        isbn,
                        "Sách " + isbn,
                        categoryId,
                        publisher,
                        Timestamp.from(NOW.minus(ageDays, ChronoUnit.DAYS)));
        for (long authorId : authorIds) {
            jdbc.update("INSERT INTO book_author VALUES (?, ?)", id, authorId);
        }
        return id;
    }

    // FR-16: chi tiết có mô tả, giá, tổng số bản và số bản sẵn sàng; khách xem được.
    @Test
    void detailShowsDescriptionPriceAndCopyCounts() throws Exception {
        long id = book("1", fiction, 1, authorA, authorB);
        insertCopy(id, "BC-1", "AVAILABLE");
        insertCopy(id, "BC-2", "BORROWED");

        getJson("/api/books/" + id, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isbn").value("1"))
                .andExpect(jsonPath("$.description").value("Mô tả dài"))
                .andExpect(jsonPath("$.price").value(70000))
                .andExpect(jsonPath("$.authors[*].name").value(contains("Tác giả A", "Tác giả B")))
                .andExpect(jsonPath("$.totalCopies").value(2))
                .andExpect(jsonPath("$.availableCopies").value(1));
        getJson("/api/books/999999", null).andExpect(status().isNotFound());
    }

    // FR-16: cùng thể loại hoặc cùng tác giả, không gồm chính nó; khớp cả hai xếp trước.
    @Test
    void similarBooksShareCategoryOrAuthorAndExcludeItself() throws Exception {
        long self = book("1", fiction, 9, authorA);
        long both = book("2", fiction, 8, authorA);
        long sameCategory = book("3", fiction, 1);
        long sameAuthor = book("4", science, 2, authorA, authorB);
        book("5", science, 3, authorB);
        book("6", science, 0);

        getJson("/api/books/" + self + "/similar", null)
                .andExpect(status().isOk())
                .andExpect(
                        jsonPath("$[*].id")
                                .value(contains((int) both, (int) sameCategory, (int) sameAuthor)));
    }

    @Test
    void similarHonoursLimitAndRejectsInvalidOnes() throws Exception {
        long self = book("1", fiction, 100);
        for (int i = 2; i < 30; i++) {
            book(String.valueOf(i), fiction, 99 - i);
        }

        getJson("/api/books/" + self + "/similar", null).andExpect(jsonPath("$", hasSize(8)));
        getJson("/api/books/" + self + "/similar?limit=3", null)
                .andExpect(jsonPath("$", hasSize(3)));
        getJson("/api/books/" + self + "/similar?limit=500", null)
                .andExpect(jsonPath("$", hasSize(20)));
        getJson("/api/books/" + self + "/similar?limit=0", null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("limit"));
        getJson("/api/books/999999/similar", null).andExpect(status().isNotFound());
    }

    @Test
    void bookWithNothingInCommonHasNoSimilarBooks() throws Exception {
        long alone = book("1", fiction, 1, authorA);
        book("2", science, 1, authorB);

        getJson("/api/books/" + alone + "/similar", null).andExpect(jsonPath("$", hasSize(0)));
    }
}
