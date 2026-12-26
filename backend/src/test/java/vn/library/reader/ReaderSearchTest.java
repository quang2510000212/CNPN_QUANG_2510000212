package vn.library.reader;

import static org.hamcrest.Matchers.contains;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

// FR-20, TC-20-01: thủ thư tra cứu độc giả theo mã thẻ, tên, email và xem chi tiết.
class ReaderSearchTest extends ReaderApiTestSupport {

    private static final LocalDate EXPIRY = LocalDate.of(2030, 1, 1);

    private long anId;

    @BeforeEach
    void seed() {
        anId = insertReader("Nguyễn Văn An", "an.nguyen", "STUDENT", "ACTIVE", EXPIRY);
        insertReader("Trần Thị Bình", "binh.tran", "LECTURER", "ACTIVE", EXPIRY.plusMonths(6));
        insertReader("Lê Công Cường", "cuong.le", "STUDENT", "LOCKED", EXPIRY.plusYears(1));
    }

    // Thủ thư nhớ một phần tên hoặc email, gõ hoa thường tùy ý.
    @Test
    void keywordMatchesNameOrEmailIgnoringCase() throws Exception {
        getReaders(librarian, "?q=NGUYỄN văn")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalItems").value(1))
                .andExpect(jsonPath("$.items[0].fullName").value("Nguyễn Văn An"));
        getReaders(librarian, "?q=BINH.TRAN@readers")
                .andExpect(jsonPath("$.items[0].fullName").value("Trần Thị Bình"));
    }

    @Test
    void keywordMatchesCardNumber() throws Exception {
        String card =
                jdbc.queryForObject(
                        "SELECT card_number FROM reader WHERE id = ?", String.class, anId);

        getReaders(librarian, "?q=" + card.toLowerCase())
                .andExpect(jsonPath("$.totalItems").value(1))
                .andExpect(jsonPath("$.items[0].id").value(anId));
    }

    // Ký tự % người dùng gõ phải tìm đúng nguyên văn, không thành "khớp tất cả".
    @Test
    void percentSignIsNotAWildcard() throws Exception {
        getReaders(librarian, "?q=%25readers").andExpect(jsonPath("$.totalItems").value(0));
    }

    // Bộ lọc kết hợp được với nhau và với từ khóa.
    @Test
    void filtersCombineWithEachOtherAndWithTheKeyword() throws Exception {
        getReaders(librarian, "?q=readers.test&type=STUDENT")
                .andExpect(jsonPath("$.totalItems").value(2));
        getReaders(librarian, "?q=readers.test&type=STUDENT&status=LOCKED")
                .andExpect(jsonPath("$.totalItems").value(1))
                .andExpect(jsonPath("$.items[0].fullName").value("Lê Công Cường"));
        getReaders(librarian, "?q=readers.test&type=LECTURER&status=LOCKED")
                .andExpect(jsonPath("$.totalItems").value(0));
    }

    // Phân trang: totalItems là tổng của cả bộ lọc, không phải của trang.
    @Test
    void paginatesWithTheTotalOfTheWholeResult() throws Exception {
        getReaders(librarian, "?q=readers.test&size=2&page=1&sort=fullName,asc")
                .andExpect(jsonPath("$.totalItems").value(3))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].fullName").value("Trần Thị Bình"));
    }

    @Test
    void sortsByExpiryDescending() throws Exception {
        getReaders(librarian, "?q=readers.test&sort=cardExpiryDate,desc")
                .andExpect(
                        jsonPath("$.items[*].fullName")
                                .value(
                                        contains(
                                                "Lê Công Cường",
                                                "Trần Thị Bình",
                                                "Nguyễn Văn An")));
    }

    @Test
    void unsupportedSortAndFilterValuesAreRejected() throws Exception {
        getReaders(librarian, "?sort=email,asc").andExpect(status().isBadRequest());
        getReaders(librarian, "?type=ROBOT").andExpect(status().isBadRequest());
        getReaders(librarian, "?size=0").andExpect(status().isBadRequest());
    }

    // FR-20: chi tiết có số sách đang mượn và khoản phạt chưa đóng; chưa có bảng mượn nên là 0.
    @Test
    void detailShowsTheCardWithZeroLoanCounts() throws Exception {
        mockMvc.perform(withToken(get("/api/readers/{id}", anId), librarian))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("Nguyễn Văn An"))
                .andExpect(jsonPath("$.email").value("an.nguyen" + TEST_DOMAIN))
                .andExpect(jsonPath("$.type").value("STUDENT"))
                .andExpect(jsonPath("$.cardExpiryDate").value("2030-01-01"))
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andExpect(jsonPath("$.openLoanCount").value(0))
                .andExpect(jsonPath("$.unpaidFineCount").value(0));
    }

    @Test
    void unknownReaderIsNotFound() throws Exception {
        mockMvc.perform(withToken(get("/api/readers/{id}", 999999999L), librarian))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }

    // TC-20-01: độc giả (vai trò READER) không được xem danh sách độc giả khác.
    @Test
    void readerRoleCannotBrowseOtherReaders() throws Exception {
        getReaders(reader, "").andExpect(status().isForbidden());
        mockMvc.perform(withToken(get("/api/readers/{id}", anId), reader))
                .andExpect(status().isForbidden());
    }
}
