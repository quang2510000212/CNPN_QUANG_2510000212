package vn.library.catalog;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import vn.library.loan.LoanTestSupport;

/** FR-17: gợi ý sách theo thể loại, tác giả đã mượn và số lượt mượn. */
class RecommendationApiTest extends LoanTestSupport {

    private static final String URL = "/api/me/recommendations";

    private final UUID account = UUID.randomUUID();
    private final String reader = readerToken(account);
    private int copies;

    // FR-17: trùng nhiều tiêu chí đứng trước, rồi sách được mượn nhiều, rồi mã nhỏ; không gợi ý
    // sách đã mượn (kể cả đã trả) và sách chẳng liên quan cũng chưa ai mượn.
    @Test
    void ranksByMatchesThenPopularityAndSkipsBorrowedBooks() throws Exception {
        long mine = insertReader("an", account);
        long other = insertReader("binh", UUID.randomUUID());
        long category = insertNamed("category", "Quen");
        long author = insertNamed("author", "Quen");

        long open = insertBook("Đang mượn", category, author);
        long returned = insertBook("Đã trả", insertNamed("category", "Cũ"), null);
        lend(mine, open);
        giveBack(lend(mine, returned));

        long both = insertBook("Trùng cả hai", category, author);
        long categoryOnly = insertBook("Cùng thể loại", category, null);
        long authorPopular = insertBook("Cùng tác giả", insertNamed("category", "A"), author);
        long popular = insertBook("Nhiều người mượn", insertNamed("category", "B"), null);
        long unrelated = insertBook("Không liên quan", insertNamed("category", "C"), null);
        lend(other, authorPopular);
        lend(other, popular);
        lend(other, popular);

        getJson(URL, reader)
                .andExpect(status().isOk())
                .andExpect(
                        jsonPath(
                                "$[*].id",
                                Matchers.contains(
                                        (int) both,
                                        (int) authorPopular,
                                        (int) categoryOnly,
                                        (int) popular)))
                .andExpect(jsonPath("$[*].id", Matchers.not(Matchers.hasItem((int) unrelated))))
                .andExpect(jsonPath("$[0].title").value("Trùng cả hai"))
                .andExpect(jsonPath("$[0].authors[0].name").value("Quen"))
                .andExpect(jsonPath("$[0].availableCopies").value(0));
        getJson(URL + "?limit=2", reader)
                .andExpect(jsonPath("$[*].id", Matchers.contains((int) both, (int) authorPopular)));
    }

    // FR-17: chưa mượn gì hoặc không có hồ sơ độc giả thì thấy sách được mượn nhiều nhất.
    @Test
    void withoutHistoryShowsMostBorrowedBooksOnly() throws Exception {
        insertReader("chi", account);
        long other = insertReader("dung", UUID.randomUUID());
        long category = insertNamed("category", "Chung");
        long once = insertBook("Một lượt", category, null);
        long twice = insertBook("Hai lượt", category, null);
        insertBook("Chưa ai mượn", category, null);
        lend(other, once);
        lend(other, twice);
        lend(other, twice);

        for (String token : new String[] {reader, librarian}) {
            getJson(URL, token)
                    .andExpect(jsonPath("$[*].id", Matchers.contains((int) twice, (int) once)));
        }
    }

    // FR-17: mặc định 8 sách, nhiều nhất 20, ít hơn 1 là yêu cầu sai.
    @Test
    void limitDefaultsToEightAndIsCappedAtTwenty() throws Exception {
        long other = insertReader("giang", UUID.randomUUID());
        long category = insertNamed("category", "Chung");
        for (int i = 0; i < 21; i++) {
            lend(other, insertBook("Sách " + i, category, null));
        }

        getJson(URL, reader).andExpect(jsonPath("$.length()").value(8));
        getJson(URL + "?limit=100", reader).andExpect(jsonPath("$.length()").value(20));
        getJson(URL + "?limit=0", reader)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("limit"));
    }

    private long insertNamed(String table, String name) {
        return jdbc.queryForObject(
                "INSERT INTO " + table + " (name) VALUES (?) RETURNING id", Long.class, name);
    }

    private long insertBook(String title, long categoryId, Long authorId) {
        long publisherId = insertNamed("publisher", "NXB " + ++copies);
        long bookId =
                jdbc.queryForObject(
                        "INSERT INTO book (isbn, title, category_id, publisher_id, publish_year,"
                                + " price) VALUES (?, ?, ?, ?, 2020, 1000) RETURNING id",
                        Long.class,
                        "GY-" + copies,
                        title,
                        categoryId,
                        publisherId);
        if (authorId != null) {
            jdbc.update(
                    "INSERT INTO book_author (book_id, author_id) VALUES (?, ?)", bookId, authorId);
        }
        return bookId;
    }

    /** Một lượt mượn trên bản sao mới của đầu sách; trả mã lượt mượn. */
    private long lend(long readerId, long bookId) {
        long copyId =
                jdbc.queryForObject(
                        "INSERT INTO book_copy (book_id, barcode, status)"
                                + " VALUES (?, ?, 'BORROWED') RETURNING id",
                        Long.class,
                        bookId,
                        "GY-C" + ++copies);
        long loanId =
                jdbc.queryForObject(
                        "INSERT INTO loan (reader_id, borrowed_date, created_by)"
                                + " VALUES (?, ?, 'thuthu01') RETURNING id",
                        Long.class,
                        readerId,
                        today());
        return jdbc.queryForObject(
                "INSERT INTO loan_item (loan_id, copy_id, due_date) VALUES (?, ?, ?) RETURNING id",
                Long.class,
                loanId,
                copyId,
                today().plusDays(14));
    }

    private void giveBack(long loanItemId) {
        jdbc.update(
                "UPDATE loan_item SET returned_at = now(), return_condition = 'GOOD',"
                        + " returned_by = 'thuthu01' WHERE id = ?",
                loanItemId);
    }
}
