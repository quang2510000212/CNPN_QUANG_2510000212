package vn.library.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.test.web.servlet.ResultActions;

/** FR-12: thêm, sửa, xóa đầu sách. */
class BookApiTest extends CatalogTestSupport {

    private long categoryId;
    private long publisherId;
    private long authorId;
    private long otherAuthorId;

    @BeforeEach
    void createReferences() {
        categoryId = insertCatalogEntry("category", "Văn học");
        publisherId = insertCatalogEntry("publisher", "Kim Đồng");
        authorId = insertCatalogEntry("author", "Đoàn Giỏi");
        otherAuthorId = insertCatalogEntry("author", "Tô Hoài");
    }

    @AfterEach
    void dropHistoryTable() {
        jdbc.execute("DROP TABLE IF EXISTS tmp_loan_history");
    }

    private String body(String isbn, String title, String authorIds, Object price) {
        return """
                {"isbn":"%s","title":"%s","authorIds":%s,"categoryId":%d,"publisherId":%d,
                 "publishYear":2020,"description":"Mô tả","price":%s}"""
                .formatted(isbn, title, authorIds, categoryId, publisherId, price);
    }

    private String validBody(String isbn) {
        return body(isbn, "Đất rừng phương Nam", "[" + authorId + "]", 85000);
    }

    private ResultActions create(String json) throws Exception {
        return postJson("/api/books", librarian, json);
    }

    // TC-12-01, FR-12: thêm sách đủ trường; kết quả là chi tiết sách và có nhật ký.
    @Test
    void createsABookAndReturnsItsDetail() throws Exception {
        create(
                        body(
                                "9786040000001",
                                "Đất rừng phương Nam",
                                "[" + authorId + "," + otherAuthorId + "]",
                                85000))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.isbn").value("9786040000001"))
                .andExpect(jsonPath("$.title").value("Đất rừng phương Nam"))
                .andExpect(
                        jsonPath("$.authors[*].name")
                                .value(containsInAnyOrder("Đoàn Giỏi", "Tô Hoài")))
                .andExpect(jsonPath("$.category.name").value("Văn học"))
                .andExpect(jsonPath("$.publisher.name").value("Kim Đồng"))
                .andExpect(jsonPath("$.price").value(85000))
                .andExpect(jsonPath("$.description").value("Mô tả"))
                .andExpect(jsonPath("$.coverUrl").doesNotExist())
                .andExpect(jsonPath("$.totalCopies").value(0))
                .andExpect(jsonPath("$.availableCopies").value(0));

        assertThat(auditEntries())
                .singleElement()
                .satisfies(
                        entry ->
                                assertThat(entry)
                                        .containsEntry("action", "CREATE")
                                        .containsEntry("entity_type", "BOOK")
                                        .containsEntry(
                                                "detail", "9786040000001 - Đất rừng phương Nam"));
    }

    // TC-12-02, FR-12: ISBN trùng là 409 gắn vào trường isbn.
    @Test
    void duplicateIsbnIsAConflict() throws Exception {
        create(validBody("9786040000001")).andExpect(status().isCreated());

        create(validBody("9786040000001"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("ISBN đã tồn tại"))
                .andExpect(jsonPath("$.errors[0].field").value("isbn"));
    }

    // NFR-10: nhiều yêu cầu cùng ISBN cùng lúc: đúng một cái được tạo, còn lại 409, không có 500.
    @Test
    void concurrentCreatesWithTheSameIsbnGiveOneCreated() throws Exception {
        int callers = 4;
        CyclicBarrier start = new CyclicBarrier(callers);
        List<CompletableFuture<Integer>> results = new ArrayList<>();
        try (ExecutorService pool = Executors.newFixedThreadPool(callers)) {
            for (int i = 0; i < callers; i++) {
                results.add(
                        CompletableFuture.supplyAsync(
                                () -> {
                                    try {
                                        start.await();
                                        return create(validBody("9786040000002"))
                                                .andReturn()
                                                .getResponse()
                                                .getStatus();
                                    } catch (Exception e) {
                                        throw new IllegalStateException(e);
                                    }
                                },
                                pool));
            }
        }

        List<Integer> statuses = results.stream().map(CompletableFuture::join).toList();

        assertThat(statuses)
                .containsOnlyOnce(201)
                .filteredOn(code -> code != 201)
                .containsOnly(409);
    }

    // CH-04, TC-12-03: giá không được ≤ 0 hay thiếu; thông báo đúng câu của SCR-07.
    @ParameterizedTest
    @ValueSource(strings = {"0", "-5", "null"})
    void priceMustBePositive(String price) throws Exception {
        create(body("9786040000003", "Sách", "[" + authorId + "]", price))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("price"))
                .andExpect(jsonPath("$.errors[0].message").value("Giá sách phải lớn hơn 0"));
    }

    // FR-12: mã tác giả, thể loại, nhà xuất bản không có thật là 400 chỉ rõ trường (không 500).
    @Test
    void unknownReferencesAreRejectedWithTheField() throws Exception {
        String json =
                """
                {"isbn":"9786040000004","title":"Sách","authorIds":[%d,999999],"categoryId":999999,
                 "publisherId":999999,"publishYear":2020,"price":1000}"""
                        .formatted(authorId);

        create(json)
                .andExpect(status().isBadRequest())
                .andExpect(
                        jsonPath("$.errors[*].field")
                                .value(
                                        containsInAnyOrder(
                                                "authorIds", "categoryId", "publisherId")));
    }

    // Độ dài cột: vượt là 400 chỉ rõ trường, không để CSDL ném lỗi thành 500.
    @Test
    void overlongTextIsRejectedWithTheField() throws Exception {
        create(body("9".repeat(21), "T".repeat(501), "[" + authorId + "]", 1000))
                .andExpect(status().isBadRequest())
                .andExpect(
                        jsonPath("$.errors[*].field").value(containsInAnyOrder("isbn", "title")));
    }

    // FR-12: bắt buộc mọi trường trừ mô tả, và có ít nhất một tác giả.
    @Test
    void requiredFieldsAreEnforced() throws Exception {
        create("{\"description\":\"chỉ có mô tả\",\"authorIds\":[]}")
                .andExpect(status().isBadRequest())
                .andExpect(
                        jsonPath("$.errors[*].field")
                                .value(
                                        containsInAnyOrder(
                                                "isbn",
                                                "title",
                                                "authorIds",
                                                "categoryId",
                                                "publisherId",
                                                "publishYear",
                                                "price")));
    }

    // Chọn trùng một tác giả hai lần không làm hỏng khóa chính của bảng nối.
    @Test
    void repeatedAuthorIsStoredOnce() throws Exception {
        create(body("9786040000005", "Sách", "[" + authorId + "," + authorId + "]", 1000))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.authors", hasSize(1)));
    }

    @Test
    void updateReplacesFieldsAndAuthors() throws Exception {
        long id = insertBook("9786040000006", "Tên cũ");

        putJson(
                        "/api/books/" + id,
                        librarian,
                        body("9786040000007", "Tên mới", "[" + otherAuthorId + "]", 99000))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isbn").value("9786040000007"))
                .andExpect(jsonPath("$.title").value("Tên mới"))
                .andExpect(jsonPath("$.price").value(99000))
                .andExpect(jsonPath("$.authors[*].name").value(containsInAnyOrder("Tô Hoài")));
    }

    @Test
    void updateToAnotherBooksIsbnIsAConflictAndMissingBookIsNotFound() throws Exception {
        insertBook("9786040000008", "A");
        long id = insertBook("9786040000009", "B");

        putJson("/api/books/" + id, librarian, validBody("9786040000008"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errors[0].field").value("isbn"));
        putJson("/api/books/999999", librarian, validBody("9786040000010"))
                .andExpect(status().isNotFound());
    }

    // TC-12-05, FR-12: sách còn bản sao đang mượn hoặc đã đặt trước thì không xóa được.
    @ParameterizedTest
    @ValueSource(strings = {"BORROWED", "RESERVED"})
    void bookWithHeldCopyCannotBeDeleted(String status) throws Exception {
        long id = insertBook("9786040000011", "Sách");
        insertCopy(id, "BC-1", "AVAILABLE");
        insertCopy(id, "BC-2", status);

        deleteJson("/api/books/" + id, librarian).andExpect(status().isConflict());

        assertThat(jdbc.queryForObject("SELECT count(*) FROM book_copy", Integer.class))
                .isEqualTo(2);
    }

    // FR-12: bản sao còn lại (sẵn sàng, hỏng, mất) được xóa theo sách; nhật ký ghi số bản sao.
    @Test
    void deletingABookRemovesItsRemainingCopies() throws Exception {
        long id = insertBook("9786040000012", "Sách");
        insertCopy(id, "BC-1", "AVAILABLE");
        insertCopy(id, "BC-2", "DAMAGED");
        insertCopy(id, "BC-3", "LOST");

        deleteJson("/api/books/" + id, librarian).andExpect(status().isNoContent());

        assertThat(jdbc.queryForObject("SELECT count(*) FROM book", Integer.class)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM book_copy", Integer.class)).isZero();
        assertThat(auditEntries())
                .singleElement()
                .satisfies(
                        entry ->
                                assertThat(entry)
                                        .containsEntry("action", "DELETE")
                                        .containsEntry(
                                                "detail",
                                                "9786040000012 - Sách, xóa kèm 3 bản sao"));
        deleteJson("/api/books/" + id, librarian).andExpect(status().isNotFound());
    }

    // FR-12: lịch sử mượn (bảng của Sprint 3) khóa ngoại vào bản sao; vi phạm khóa ngoại phải ra
    // 409, không phải 500, và không mất bản sao nào.
    @Test
    void foreignKeyFromFutureLoanHistoryBlocksDeletion() throws Exception {
        long id = insertBook("9786040000013", "Sách");
        insertCopy(id, "BC-1", "AVAILABLE");
        long historical = insertCopy(id, "BC-2", "AVAILABLE");
        jdbc.execute("CREATE TABLE tmp_loan_history (copy_id bigint REFERENCES book_copy (id))");
        jdbc.update("INSERT INTO tmp_loan_history VALUES (?)", historical);

        deleteJson("/api/books/" + id, librarian)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONFLICT"));

        assertThat(jdbc.queryForObject("SELECT count(*) FROM book_copy", Integer.class))
                .isEqualTo(2);
    }

    // FR-11: danh mục đang có sách dùng thì không xóa được (409), kể cả tác giả và nhà xuất bản.
    @ParameterizedTest
    @ValueSource(strings = {"categories", "authors", "publishers"})
    void catalogEntryInUseCannotBeDeleted(String kind) throws Exception {
        long id = insertBook("9786040000014", "Sách");
        String column =
                switch (kind) {
                    case "categories" -> "category_id";
                    case "publishers" -> "publisher_id";
                    default -> null;
                };
        long entryId =
                column != null
                        ? jdbc.queryForObject(
                                "SELECT " + column + " FROM book WHERE id = ?", Long.class, id)
                        : jdbc.queryForObject(
                                "SELECT author_id FROM book_author WHERE book_id = ?",
                                Long.class,
                                id);

        deleteJson("/api/" + kind + "/" + entryId, admin)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Không xóa được: đang được sách sử dụng"));
    }

    @Test
    void readerCannotWriteBooks() throws Exception {
        postJson("/api/books", reader, validBody("9786040000015"))
                .andExpect(status().isForbidden());
    }
}
