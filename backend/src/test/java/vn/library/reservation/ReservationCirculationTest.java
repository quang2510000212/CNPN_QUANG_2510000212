package vn.library.reservation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.test.web.servlet.ResultActions;

/** Đặt trước trong mượn (FR-26), trả (FR-29), gia hạn (FR-33) và xóa sách (FR-12, FR-14). */
class ReservationCirculationTest extends ReservationTestSupport {

    private final UUID account = UUID.randomUUID();
    private final String token = readerToken(account);

    // FR-26, ERD mục 4: người được giữ mượn được tới hết ngày cuối; lượt đặt hoàn tất.
    @Test
    void theHolderBorrowsTheHeldCopyOnTheLastDay() throws Exception {
        long copy = insertCopy("C-1", "AVAILABLE");
        long me = reader("giu");
        long id = insertReady(me, copy, today());

        borrow(me, "C-1").andExpect(status().isCreated());

        assertThat(statusOf(id)).isEqualTo("FULFILLED");
        assertThat(copyStatus(copy)).isEqualTo("BORROWED");
        assertThat(brokenInvariants()).isEmpty();
    }

    // FR-26: bản đang giữ không thuộc về người khác, kể cả người đang chờ sau.
    @Test
    void nobodyElseCanBorrowAHeldCopy() throws Exception {
        long copy = insertCopy("C-10", "AVAILABLE");
        long id = insertReady(reader("giu"), copy, today());
        long other = reader("khac");
        long waitingId = insertWaiting(other, bookOf(copy), 5);

        borrow(other, "C-10")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("COPY_NOT_AVAILABLE"));

        assertThat(statusOf(id)).isEqualTo("READY");
        assertThat(statusOf(waitingId)).isEqualTo("WAITING");
    }

    // FR-31: quá hạn giữ thì không mượn được nữa, dù tác vụ 00:05 chưa chạy.
    @Test
    void anOverdueHoldCannotBeBorrowed() throws Exception {
        long copy = insertCopy("C-20", "AVAILABLE");
        long me = reader("tre");
        long id = insertReady(me, copy, today().minusDays(1));

        borrow(me, "C-20").andExpect(jsonPath("$.code").value("COPY_NOT_AVAILABLE"));

        assertThat(statusOf(id)).isEqualTo("READY");
    }

    // FR-26: được giữ bản này mà lấy bản khác trên kệ thì đã có sách, bản đang giữ được thả ra.
    @Test
    void borrowingAnotherCopyReleasesTheHeldOne() throws Exception {
        long held = insertCopy("C-30", "AVAILABLE");
        long other = addCopy(bookOf(held), "C-31", "AVAILABLE");
        long me = reader("giu");
        long id = insertReady(me, held, today().plusDays(1));

        borrow(me, "C-31").andExpect(status().isCreated());

        assertThat(statusOf(id)).isEqualTo("FULFILLED");
        assertThat(copyStatus(held)).isEqualTo("AVAILABLE");
        assertThat(copyStatus(other)).isEqualTo("BORROWED");
        assertThat(brokenInvariants()).isEmpty();
    }

    // FR-26: mượn cả bản đang giữ lẫn bản khác trong một phiếu, theo thứ tự nào cũng không được
    // thả nhầm bản đang giữ.
    @ParameterizedTest
    @ValueSource(strings = {"C-40,C-41", "C-41,C-40"})
    void borrowingBothCopiesDoesNotReleaseTheHeldOne(String barcodes) throws Exception {
        long held = insertCopy("C-40", "AVAILABLE");
        long other = addCopy(bookOf(held), "C-41", "AVAILABLE");
        long me = reader("giu");
        long id = insertReady(me, held, today());

        borrow(me, barcodes.split(",")).andExpect(status().isCreated());

        assertThat(statusOf(id)).isEqualTo("FULFILLED");
        assertThat(List.of(copyStatus(held), copyStatus(other))).containsOnly("BORROWED");
        assertThat(notifiedReaders()).isEmpty();
        assertThat(brokenInvariants()).isEmpty();
    }

    // FR-26, FR-31: thẻ mất hợp lệ sau khi đặt thì không mượn được nhưng vẫn giữ chỗ.
    @Test
    void anInvalidCardKeepsTheHoldButCannotBorrow() throws Exception {
        long copy = insertCopy("C-50", "AVAILABLE");
        long me = reader("khoa");
        long id = insertReady(me, copy, today().plusDays(2));
        jdbc.update("UPDATE reader SET status = 'LOCKED' WHERE id = ?", me);

        borrow(me, "C-50").andExpect(jsonPath("$.code").value("BORROW_NOT_ALLOWED"));

        assertThat(statusOf(id)).isEqualTo("READY");
        assertThat(copyStatus(copy)).isEqualTo("RESERVED");
    }

    // FR-29: chỉ sách trả tốt mới giao được cho người chờ.
    @ParameterizedTest
    @ValueSource(strings = {"DAMAGED", "LOST"})
    void damagedOrLostReturnsAreNotPassedOn(String condition) throws Exception {
        long copy = insertCopy("C-60", "AVAILABLE");
        long item = lend(reader("muon"), copy);
        long waitingId = insertWaiting(reader("cho"), bookOf(copy), 5);

        postJson(
                        "/api/returns",
                        librarian,
                        "{\"items\":[{\"loanItemId\":"
                                + item
                                + ",\"condition\":\""
                                + condition
                                + "\"}]}")
                .andExpect(status().isOk());

        assertThat(statusOf(waitingId)).isEqualTo("WAITING");
        assertThat(copyStatus(copy)).isEqualTo(condition);
        assertThat(notifiedReaders()).isEmpty();
    }

    // FR-33: có người đang chờ đầu sách thì không gia hạn, và danh sách của tôi nói trước điều đó,
    // chỉ cho đúng cuốn ấy.
    @Test
    void aWaitingReaderBlocksRenewal() throws Exception {
        long me = insertReader("toi", account);
        long wanted = insertOpenLoanItem(me, "C-70", today().plusDays(2));
        insertOpenLoanItem(me, "C-71", today().plusDays(3));
        long book =
                jdbc.queryForObject(
                        "SELECT book_id FROM book_copy WHERE barcode = 'C-70'", Long.class);
        insertWaiting(reader("cho"), book, 5);

        renew(wanted)
                .andExpect(status().isBadRequest())
                .andExpect(
                        jsonPath(
                                "$.errors[*].code",
                                Matchers.contains("BOOK_HAS_WAITING_RESERVATION")));
        getJson("/api/me/loan-items?status=OPEN", token)
                .andExpect(jsonPath("$.items[0].renewable").value(false))
                .andExpect(
                        jsonPath("$.items[0].renewBlockReasons[0].code")
                                .value("BOOK_HAS_WAITING_RESERVATION"))
                .andExpect(jsonPath("$.items[1].renewable").value(true));
    }

    // FR-33: người đã được giữ một bản khác không còn là người đang chờ.
    @Test
    void aHeldReservationDoesNotBlockRenewal() throws Exception {
        long mine = insertCopy("C-80", "AVAILABLE");
        long item = lend(insertReader("toi", account), mine);
        long spare = addCopy(bookOf(mine), "C-81", "AVAILABLE");
        insertReady(reader("giu"), spare, today());

        renew(item).andExpect(status().isOk());
    }

    // FR-12, FR-14, TC-12-06, TC-14-01: lịch sử đặt trước phải còn, nên không xóa được.
    @Test
    void booksAndCopiesWithReservationHistoryCannotBeDeleted() throws Exception {
        long copy = insertCopy("C-90", "AVAILABLE");
        long id = insertReady(reader("cu"), copy, today());
        jdbc.update("UPDATE reservation SET status = 'CANCELLED' WHERE id = ?", id);
        jdbc.update("UPDATE book_copy SET status = 'AVAILABLE' WHERE id = ?", copy);
        long waitedCopy = insertCopy("C-91", "DAMAGED");
        insertWaiting(reader("cho"), bookOf(waitedCopy), 5);

        mockMvc.perform(withToken(delete("/api/copies/" + copy), librarian))
                .andExpect(status().isConflict());
        mockMvc.perform(withToken(delete("/api/books/" + bookOf(copy)), librarian))
                .andExpect(status().isConflict());
        mockMvc.perform(withToken(delete("/api/books/" + bookOf(waitedCopy)), librarian))
                .andExpect(status().isConflict());
        assertThat(copyStatus(waitedCopy)).isEqualTo("DAMAGED");
    }

    private ResultActions borrow(long readerId, String... barcodes) throws Exception {
        String list =
                Arrays.stream(barcodes)
                        .map(barcode -> "\"" + barcode + "\"")
                        .collect(Collectors.joining(",", "[", "]"));
        return postJson(
                "/api/loans",
                librarian,
                "{\"cardNumber\":\"" + cardNumberOf(readerId) + "\",\"barcodes\":" + list + "}");
    }

    private ResultActions renew(long itemId) throws Exception {
        return postJson("/api/me/loan-items/" + itemId + "/renew", token, null);
    }
}
