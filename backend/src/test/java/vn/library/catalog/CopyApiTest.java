package vn.library.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.Connection;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import javax.sql.DataSource;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;

/** FR-14: bản sao của đầu sách. */
class CopyApiTest extends CatalogTestSupport {

    @Autowired private DataSource dataSource;

    private long bookId;

    @BeforeEach
    void createBook() {
        bookId = insertBook("9786040000100", "Sách có bản sao");
    }

    @AfterEach
    void dropHistoryTable() {
        jdbc.execute("DROP TABLE IF EXISTS tmp_loan_history");
    }

    private String copyStatus(long id) {
        return jdbc.queryForObject("SELECT status FROM book_copy WHERE id = ?", String.class, id);
    }

    // FR-14: thêm bản sao mới luôn ở trạng thái sẵn sàng và được tính vào số bản của sách.
    @Test
    void addedCopyIsAvailableAndCounted() throws Exception {
        postJson(
                        "/api/books/" + bookId + "/copies",
                        librarian,
                        "{\"barcode\":\" BC-001 \",\"shelfLocation\":\"A1\"}")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.barcode").value("BC-001"))
                .andExpect(jsonPath("$.shelfLocation").value("A1"))
                .andExpect(jsonPath("$.status").value("AVAILABLE"));

        getJson("/api/books/" + bookId + "/copies", librarian)
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].barcode").value("BC-001"));
        assertThat(auditEntries())
                .singleElement()
                .satisfies(
                        entry ->
                                assertThat(entry)
                                        .containsEntry("action", "CREATE")
                                        .containsEntry("entity_type", "BOOK_COPY")
                                        .containsEntry("detail", "BC-001"));
    }

    // FR-14: mã vạch duy nhất, kể cả với hai yêu cầu cùng lúc (409, không 500).
    @Test
    void duplicateBarcodeIsAConflict() throws Exception {
        insertCopy(bookId, "BC-DUP", "AVAILABLE");

        postJson("/api/books/" + bookId + "/copies", librarian, "{\"barcode\":\"BC-DUP\"}")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Mã vạch đã tồn tại"))
                .andExpect(jsonPath("$.errors[0].field").value("barcode"));
    }

    @Test
    void concurrentCreatesWithTheSameBarcodeGiveOneCreated() throws Exception {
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
                                        return postJson(
                                                        "/api/books/" + bookId + "/copies",
                                                        librarian,
                                                        "{\"barcode\":\"BC-RACE\"}")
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

    @Test
    void barcodeIsRequiredAndLimitedToTheColumnLength() throws Exception {
        postJson("/api/books/" + bookId + "/copies", librarian, "{\"barcode\":\" \"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("barcode"));
        postJson(
                        "/api/books/" + bookId + "/copies",
                        librarian,
                        "{\"barcode\":\""
                                + "9".repeat(51)
                                + "\",\"shelfLocation\":\""
                                + "k".repeat(101)
                                + "\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors", hasSize(2)));
        postJson("/api/books/999999/copies", librarian, "{\"barcode\":\"X\"}")
                .andExpect(status().isNotFound());
    }

    // FR-14: sửa kệ và trạng thái (hỏng, mất, sẵn sàng) được; mọi trạng thái được ghi vào nhật ký.
    @Test
    void shelfAndNonLoanStatusesCanBeEdited() throws Exception {
        long id = insertCopy(bookId, "BC-1", "AVAILABLE");

        putJson("/api/copies/" + id, librarian, "{\"shelfLocation\":\"B2\",\"status\":\"DAMAGED\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.shelfLocation").value("B2"))
                .andExpect(jsonPath("$.status").value("DAMAGED"));
        putJson(
                        "/api/copies/" + id,
                        librarian,
                        "{\"shelfLocation\":\"B2\",\"status\":\"AVAILABLE\"}")
                .andExpect(jsonPath("$.status").value("AVAILABLE"));

        assertThat(auditEntries())
                .extracting(entry -> entry.get("detail"))
                .containsExactly("BC-1: AVAILABLE → DAMAGED", "BC-1: DAMAGED → AVAILABLE");
    }

    // FR-14: không đổi tay sang hoặc khỏi BORROWED, RESERVED; giữ nguyên và sửa kệ thì được.
    @ParameterizedTest
    @CsvSource({
        "AVAILABLE, BORROWED",
        "AVAILABLE, RESERVED",
        "DAMAGED, BORROWED",
        "BORROWED, AVAILABLE",
        "BORROWED, LOST",
        "BORROWED, RESERVED",
        "RESERVED, AVAILABLE",
        "RESERVED, DAMAGED"
    })
    void statusCannotMoveToOrFromLoanStates(String from, String to) throws Exception {
        long id = insertCopy(bookId, "BC-1", from);

        putJson("/api/copies/" + id, librarian, "{\"status\":\"" + to + "\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("COPY_STATUS_NOT_EDITABLE"));

        assertThat(copyStatus(id)).isEqualTo(from);
    }

    @ParameterizedTest
    @CsvSource({"BORROWED", "RESERVED"})
    void shelfOfALoanedCopyCanBeEditedWhileItsStatusStays(String held) throws Exception {
        long id = insertCopy(bookId, "BC-1", held);

        putJson(
                        "/api/copies/" + id,
                        librarian,
                        "{\"shelfLocation\":\"C3\",\"status\":\"" + held + "\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.shelfLocation").value("C3"));
    }

    // NFR-10: trạng thái cũ được đọc sau khi khóa dòng. Một lần mượn đang ghi dở (chưa commit)
    // làm bản sao thành BORROWED thì yêu cầu sửa sang LOST phải thấy BORROWED và bị từ chối, thay
    // vì đè lên.
    @Test
    void statusCheckWaitsForAConcurrentLoanAndSeesItsResult() throws Exception {
        long id = insertCopy(bookId, "BC-1", "AVAILABLE");

        try (Connection loan = dataSource.getConnection();
                ExecutorService pool = Executors.newSingleThreadExecutor()) {
            loan.setAutoCommit(false);
            try (Statement statement = loan.createStatement()) {
                statement.executeUpdate(
                        "UPDATE book_copy SET status = 'BORROWED' WHERE id = " + id);
            }
            CompletableFuture<Integer> edit =
                    CompletableFuture.supplyAsync(
                            () -> {
                                try {
                                    return putJson(
                                                    "/api/copies/" + id,
                                                    librarian,
                                                    "{\"status\":\"LOST\"}")
                                            .andReturn()
                                            .getResponse()
                                            .getStatus();
                                } catch (Exception e) {
                                    throw new IllegalStateException(e);
                                }
                            },
                            pool);
            TimeUnit.MILLISECONDS.sleep(500);
            loan.commit();

            assertThat(edit.get(10, TimeUnit.SECONDS)).isEqualTo(400);
        }
        assertThat(copyStatus(id)).isEqualTo("BORROWED");
    }

    // FR-14: không xóa bản sao đang mượn hoặc đã đặt trước; còn lại xóa được.
    @ParameterizedTest
    @CsvSource({"BORROWED", "RESERVED"})
    void heldCopyCannotBeDeleted(String held) throws Exception {
        long id = insertCopy(bookId, "BC-1", held);

        deleteJson("/api/copies/" + id, librarian).andExpect(status().isConflict());
    }

    @Test
    void availableCopyIsDeletedAndAudited() throws Exception {
        long id = insertCopy(bookId, "BC-1", "AVAILABLE");

        deleteJson("/api/copies/" + id, librarian).andExpect(status().isNoContent());

        assertThat(jdbc.queryForObject("SELECT count(*) FROM book_copy", Integer.class)).isZero();
        assertThat(auditEntries())
                .extracting(entry -> entry.get("action"), entry -> entry.get("detail"))
                .containsExactly(org.assertj.core.groups.Tuple.tuple("DELETE", "BC-1"));
        deleteJson("/api/copies/" + id, librarian).andExpect(status().isNotFound());
    }

    // FR-14: bản sao đã có lịch sử mượn (khóa ngoại của Sprint 3) không xóa được: 409 không 500.
    @Test
    void copyWithLoanHistoryCannotBeDeleted() throws Exception {
        long id = insertCopy(bookId, "BC-1", "AVAILABLE");
        jdbc.execute("CREATE TABLE tmp_loan_history (copy_id bigint REFERENCES book_copy (id))");
        jdbc.update("INSERT INTO tmp_loan_history VALUES (?)", id);

        deleteJson("/api/copies/" + id, librarian).andExpect(status().isConflict());
    }

    // SCR-07: màn hình bản sao cần BOOK_VIEW; độc giả không xem được danh sách, khách bị 401.
    @Test
    void listIsRestrictedToBookViewers() throws Exception {
        insertCopy(bookId, "BC-1", "AVAILABLE");

        getJson("/api/books/" + bookId + "/copies", reader).andExpect(status().isForbidden());
        getJson("/api/books/" + bookId + "/copies", null).andExpect(status().isUnauthorized());
        getJson("/api/books/" + bookId + "/copies", admin)
                .andExpect(jsonPath("$[*].barcode").value(contains("BC-1")));
        getJson("/api/books/999999/copies", admin).andExpect(status().isNotFound());
    }
}
