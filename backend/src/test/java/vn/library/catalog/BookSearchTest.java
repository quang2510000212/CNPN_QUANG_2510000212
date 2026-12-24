package vn.library.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.slf4j.LoggerFactory;

/** FR-15: tra cứu sách công khai, tìm không phân biệt hoa thường và dấu, lọc, sắp xếp. */
class BookSearchTest extends CatalogTestSupport {

    private static final Instant NOW = Instant.now().truncatedTo(ChronoUnit.SECONDS);

    private long fiction;
    private long science;
    private long kimDong;
    private long tre;
    private long doanGioi;
    private long toHoai;
    private long namCao;

    private long dat;
    private long de;
    private long chi;

    @BeforeEach
    void createBooks() {
        fiction = insertCatalogEntry("category", "Văn học");
        science = insertCatalogEntry("category", "Khoa học");
        kimDong = insertCatalogEntry("publisher", "Kim Đồng");
        tre = insertCatalogEntry("publisher", "Trẻ");
        doanGioi = insertCatalogEntry("author", "Đoàn Giỏi");
        toHoai = insertCatalogEntry("author", "Tô Hoài");
        namCao = insertCatalogEntry("author", "Nam Cao");

        dat = book("9786040000001", "Đất rừng phương Nam", 1957, fiction, kimDong, 3, doanGioi);
        de = book("9786040000002", "Dế Mèn phiêu lưu ký", 1941, fiction, kimDong, 2, toHoai);
        chi = book("9786040000003", "Chí Phèo", 1941, science, tre, 1, namCao, toHoai);
    }

    private long book(
            String isbn,
            String title,
            int year,
            long categoryId,
            long publisherId,
            int ageDays,
            long... authorIds) {
        long id =
                jdbc.queryForObject(
                        "INSERT INTO book (isbn, title, category_id, publisher_id, publish_year,"
                                + " price, created_at) VALUES (?, ?, ?, ?, ?, 10000, ?)"
                                + " RETURNING id",
                        Long.class,
                        isbn,
                        title,
                        categoryId,
                        publisherId,
                        year,
                        Timestamp.from(NOW.minus(ageDays, ChronoUnit.DAYS)));
        for (long authorId : authorIds) {
            jdbc.update("INSERT INTO book_author VALUES (?, ?)", id, authorId);
        }
        return id;
    }

    @AfterEach
    void removeBooks() {
        jdbc.update("DELETE FROM book_copy");
        jdbc.update("DELETE FROM book");
    }

    // FR-15, NFR-07: gõ không dấu, sai hoa thường vẫn ra "Đất rừng phương Nam" (cả chữ "đ").
    @ParameterizedTest
    @ValueSource(strings = {"dat rung phuong nam", "ĐẤT RỪNG", "rung phuong", "  Phương NAM "})
    void searchIgnoresCaseAndAccentsIncludingD(String keyword) throws Exception {
        getJson("/api/books?q=" + keyword, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[*].title").value(contains("Đất rừng phương Nam")))
                .andExpect(jsonPath("$.totalItems").value(1));
    }

    // FR-15: từ khóa được chuẩn hóa bằng chính fold_text của CSDL, nên gõ nguyên tên có gạch dài,
    // nháy cong, ba chấm, ø, œ, ß vẫn ra đúng sách (trước đây Java giữ nguyên các ký tự này).
    @ParameterizedTest
    @MethodSource("foldedKeywords")
    void keywordIsFoldedByTheDatabaseRules(String keyword, String expectedTitle) throws Exception {
        book("9786040000010", "Đắc nhân tâm – Bản mới", 2000, fiction, kimDong, 4);
        book("9786040000011", "\"Quote\" 'a' b...", 2000, fiction, kimDong, 4);
        book("9786040000012", "Søren Œuvre Straße", 2000, fiction, kimDong, 4);

        send(get("/api/books").param("q", keyword), null, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[*].title").value(contains(expectedTitle)));
    }

    static Stream<Arguments> foldedKeywords() {
        String dash = "Đắc nhân tâm – Bản mới";
        String quote = "\"Quote\" 'a' b...";
        String soren = "Søren Œuvre Straße";
        return Stream.of(
                Arguments.of("Đắc nhân tâm – Bản mới", dash),
                Arguments.of("đắc nhân tâm - bản mới", dash),
                Arguments.of("dac nhan tam — ban moi", dash),
                Arguments.of("“Quote” ‘a’ b…", quote),
                Arguments.of("\"quote\" 'a' b...", quote),
                Arguments.of("Søren Œuvre Straße", soren),
                Arguments.of("soren oeuvre strasse", soren));
    }

    // Từ khóa có %, _, \ vẫn là chữ thường sau khi chuẩn hóa ở CSDL.
    @Test
    void wildcardsStayLiteralInRealTitles() throws Exception {
        book("9786040000020", "Giảm 50% _ đặc biệt \\ hết", 2000, fiction, kimDong, 4);
        book("9786040000021", "Giảm 50 X đặc biệt", 2000, fiction, kimDong, 4);

        for (String keyword : List.of("50% _ đặc", "_ đặc biệt \\ hết", "50%")) {
            send(get("/api/books").param("q", keyword), null, null)
                    .andExpect(
                            jsonPath("$.items[*].title")
                                    .value(contains("Giảm 50% _ đặc biệt \\ hết")));
        }
    }

    // FR-15: tìm theo tên tác giả (cả khi sách có nhiều tác giả) và theo ISBN.
    @Test
    void searchMatchesAuthorAndIsbn() throws Exception {
        getJson("/api/books?q=to hoai", null)
                .andExpect(
                        jsonPath("$.items[*].title")
                                .value(containsInAnyOrder("Dế Mèn phiêu lưu ký", "Chí Phèo")));
        getJson("/api/books?q=doan gioi", null).andExpect(jsonPath("$.items", hasSize(1)));
        getJson("/api/books?q=9786040000003", null)
                .andExpect(jsonPath("$.items[*].title").value(contains("Chí Phèo")));
        getJson("/api/books?q=khong co sach nay", null)
                .andExpect(jsonPath("$.items", hasSize(0)))
                .andExpect(jsonPath("$.totalItems").value(0));
    }

    // Ký tự % và _ do người dùng gõ là chữ thường, không phải ký tự đại diện của LIKE.
    @ParameterizedTest
    @ValueSource(strings = {"%25", "_", "%25%25"})
    void likeWildcardsAreLiteral(String keyword) throws Exception {
        getJson("/api/books?q=" + keyword, null).andExpect(jsonPath("$.items", hasSize(0)));
    }

    @Test
    void filtersCombineWithAnd() throws Exception {
        getJson("/api/books?categoryId=" + fiction, null)
                .andExpect(jsonPath("$.totalItems").value(2));
        getJson("/api/books?publisherId=" + tre, null)
                .andExpect(jsonPath("$.items[*].id").value(contains((int) chi)));
        getJson("/api/books?authorId=" + toHoai, null).andExpect(jsonPath("$.totalItems").value(2));
        getJson("/api/books?authorId=" + toHoai + "&categoryId=" + science, null)
                .andExpect(jsonPath("$.items[*].id").value(contains((int) chi)));
        getJson("/api/books?q=nam&categoryId=" + science, null)
                .andExpect(jsonPath("$.items[*].id").value(contains((int) chi)));
    }

    // Khoảng năm tính cả hai đầu mút.
    @Test
    void yearRangeIncludesBothEnds() throws Exception {
        getJson("/api/books?yearFrom=1941&yearTo=1941", null)
                .andExpect(jsonPath("$.items", hasSize(2)));
        getJson("/api/books?yearFrom=1942", null)
                .andExpect(jsonPath("$.items[*].id").value(contains((int) dat)));
        getJson("/api/books?yearTo=1940", null).andExpect(jsonPath("$.items", hasSize(0)));
    }

    // FR-15: "còn sẵn" chỉ gồm sách có ít nhất một bản AVAILABLE; bản mượn, hỏng không tính.
    @Test
    void availableFilterKeepsOnlyBooksWithAnAvailableCopy() throws Exception {
        insertCopy(dat, "BC-1", "AVAILABLE");
        insertCopy(dat, "BC-2", "BORROWED");
        insertCopy(de, "BC-3", "BORROWED");
        insertCopy(chi, "BC-4", "DAMAGED");

        getJson("/api/books?available=true", null)
                .andExpect(jsonPath("$.items[*].id").value(contains((int) dat)))
                .andExpect(jsonPath("$.totalItems").value(1));
        getJson("/api/books?available=false", null).andExpect(jsonPath("$.totalItems").value(3));
    }

    @Test
    void cardCarriesAuthorsCategoryPublisherAndCopyCounts() throws Exception {
        insertCopy(chi, "BC-1", "AVAILABLE");
        insertCopy(chi, "BC-2", "BORROWED");
        insertCopy(chi, "BC-3", "AVAILABLE");

        getJson("/api/books?q=chi pheo", null)
                .andExpect(jsonPath("$.items[0].isbn").value("9786040000003"))
                .andExpect(
                        jsonPath("$.items[0].authors[*].name")
                                .value(contains("Nam Cao", "Tô Hoài")))
                .andExpect(jsonPath("$.items[0].category.name").value("Khoa học"))
                .andExpect(jsonPath("$.items[0].publisher.name").value("Trẻ"))
                .andExpect(jsonPath("$.items[0].publishYear").value(1941))
                .andExpect(jsonPath("$.items[0].coverUrl").doesNotExist())
                .andExpect(jsonPath("$.items[0].totalCopies").value(3))
                .andExpect(jsonPath("$.items[0].availableCopies").value(2))
                .andExpect(jsonPath("$.items[0].description").doesNotExist());
        getJson("/api/books?q=dat rung", null)
                .andExpect(jsonPath("$.items[0].totalCopies").value(0))
                .andExpect(jsonPath("$.items[0].availableCopies").value(0));
    }

    // FR-15, hợp đồng mục 4: mặc định mới nhất trước; sắp xếp theo tên, năm; trường khác 400.
    @Test
    void sortsByCreatedAtTitleAndYear() throws Exception {
        getJson("/api/books", null)
                .andExpect(
                        jsonPath("$.items[*].id").value(contains((int) chi, (int) de, (int) dat)));
        getJson("/api/books?sort=title,asc", null)
                .andExpect(
                        jsonPath("$.items[*].id").value(contains((int) chi, (int) de, (int) dat)));
        getJson("/api/books?sort=title,desc", null)
                .andExpect(
                        jsonPath("$.items[*].id").value(contains((int) dat, (int) de, (int) chi)));
        getJson("/api/books?sort=publishYear,desc&size=1", null)
                .andExpect(jsonPath("$.items[0].id").value((int) dat));
        getJson("/api/books?sort=price,asc", null).andExpect(status().isBadRequest());
        getJson("/api/books?sort=title", null).andExpect(status().isBadRequest());
    }

    @Test
    void pagingFollowsTheContract() throws Exception {
        getJson("/api/books?size=2&page=1", null)
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.page").value(1))
                .andExpect(jsonPath("$.size").value(2))
                .andExpect(jsonPath("$.totalItems").value(3))
                .andExpect(jsonPath("$.totalPages").value(2));
        getJson("/api/books?size=1000", null).andExpect(jsonPath("$.size").value(100));
        getJson("/api/books?page=-1", null).andExpect(status().isBadRequest());
        getJson("/api/books?categoryId=abc", null).andExpect(status().isBadRequest());
    }

    // Chống N+1: số câu truy vấn của một trang không phụ thuộc số sách trong trang.
    @Test
    void queryCountDoesNotGrowWithThePageSize() throws Exception {
        for (int i = 0; i < 30; i++) {
            long id =
                    book(
                            "97860500" + i,
                            "Sách số " + i,
                            2000,
                            fiction,
                            kimDong,
                            5,
                            doanGioi,
                            toHoai);
            insertCopy(id, "BC-N" + i, "AVAILABLE");
        }
        Logger sqlLog =
                (Logger) LoggerFactory.getLogger("org.springframework.jdbc.core.JdbcTemplate");
        Level previous = sqlLog.getLevel();
        ListAppender<ILoggingEvent> appender = new ListAppender<>();
        appender.start();
        sqlLog.setLevel(Level.DEBUG);
        sqlLog.addAppender(appender);
        try {
            getJson("/api/books?size=33", null).andExpect(jsonPath("$.items", hasSize(33)));
        } finally {
            sqlLog.detachAppender(appender);
            sqlLog.setLevel(previous);
        }

        List<String> statements =
                appender.list.stream()
                        .map(ILoggingEvent::getFormattedMessage)
                        .filter(message -> message.startsWith("Executing prepared SQL statement"))
                        .toList();
        // Mã sách, đếm, thông tin sách, tác giả, số bản sao.
        assertThat(statements).hasSize(5);
    }

    // Khách và độc giả đều tra cứu được (công khai).
    @Test
    void searchIsPublic() throws Exception {
        getJson("/api/books", null).andExpect(status().isOk());
        getJson("/api/books", reader).andExpect(status().isOk());
    }
}
