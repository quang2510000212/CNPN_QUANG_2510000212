package vn.library.reservation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;

/** FR-30: độc giả đặt trước, hủy, xem vị trí của mình. */
class ReservationApiTest extends ReservationTestSupport {

    private final UUID account = UUID.randomUUID();
    private final String token = readerToken(account);

    // FR-30, FR-10: hết bản sẵn sàng thì được đặt, biết mình đứng thứ mấy, và có nhật ký.
    @Test
    void reservingJoinsTheEndOfTheQueue() throws Exception {
        long book = bookWithNoFreeCopy("R-1");
        insertWaiting(reader("truoc"), book, 5);
        long me = insertReader("toi", account);

        reserve(token, book)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("WAITING"))
                .andExpect(jsonPath("$.queuePosition").value(2))
                .andExpect(jsonPath("$.holdUntil").isEmpty())
                .andExpect(jsonPath("$.book.id").value(book))
                .andExpect(jsonPath("$.reader.id").value(me));

        Map<String, Object> log =
                jdbc.queryForMap("SELECT action, entity_type, detail FROM audit_log");
        assertThat(log)
                .containsEntry("action", "RESERVE")
                .containsEntry("entity_type", "RESERVATION")
                .containsEntry("detail", "Thẻ " + cardNumberOf(me) + " đặt trước Sách R-1");
    }

    // FR-30, CH-02, CH-05: nêu mọi lý do cùng lúc, hỏi trước và đặt thật trả lời giống nhau.
    @Test
    void everyReasonIsReportedByBothApis() throws Exception {
        long copy = insertCopy("R-10", "AVAILABLE");
        long book = bookOf(copy);
        long mine = addCopy(book, "R-11", "AVAILABLE");
        long me = insertReader("toi", account);
        lend(me, mine);
        long overdue = insertOpenLoanItem(me, "R-12", today().minusDays(1));
        insertUnpaidFine(overdue, "LATE", 5000);
        insertWaiting(me, book, 1);
        jdbc.update(
                "UPDATE reader SET status = 'LOCKED', card_expiry_date = ? WHERE id = ?",
                today().minusDays(1),
                me);
        var all =
                Matchers.contains(
                        "CARD_LOCKED",
                        "CARD_EXPIRED",
                        "UNPAID_FINE",
                        "HAS_OVERDUE_LOAN",
                        "BOOK_AVAILABLE",
                        "ALREADY_RESERVED",
                        "ALREADY_BORROWING");

        getJson("/api/books/" + book + "/reservation-eligibility", token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.eligible").value(false))
                .andExpect(jsonPath("$.reasons[*].code", all))
                .andExpect(jsonPath("$.activeReservation.status").value("WAITING"));
        reserve(token, book)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("RESERVE_NOT_ALLOWED"))
                .andExpect(jsonPath("$.errors[*].code", all));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM audit_log", Integer.class)).isZero();
    }

    // FR-30: đã đạt số sách tối đa vẫn được đặt, vì số lượng kiểm khi mượn.
    @Test
    void reachingTheLoanLimitDoesNotBlockReserving() throws Exception {
        long book = bookWithNoFreeCopy("R-20");
        long me = insertReader("toi", account);
        insertOpenLoanItem(me, "R-21", today().plusDays(3));
        jdbc.update("UPDATE loan_rules SET max_books_student = 1");

        getJson("/api/books/" + book + "/reservation-eligibility", token)
                .andExpect(jsonPath("$.eligible").value(true))
                .andExpect(jsonPath("$.reasons").isEmpty())
                .andExpect(jsonPath("$.activeReservation").isEmpty());
        reserve(token, book).andExpect(status().isCreated());
    }

    // FR-30: người có quyền nhưng không có hồ sơ thì không đặt được, và được nói rõ vì sao.
    @Test
    void accountWithoutProfileCannotReserve() throws Exception {
        long book = bookWithNoFreeCopy("R-30");
        insertWaiting(reader("khac"), book, 1);

        getJson("/api/me/reservations", token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items").isEmpty())
                .andExpect(jsonPath("$.totalItems").value(0));
        reserve(token, book)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("READER_PROFILE_REQUIRED"));
        getJson("/api/books/" + book + "/reservation-eligibility", token)
                .andExpect(jsonPath("$.eligible").value(false))
                .andExpect(jsonPath("$.reasons[0].code").value("READER_PROFILE_REQUIRED"))
                .andExpect(
                        jsonPath("$.reasons[0].message").value("Tài khoản không có hồ sơ độc giả"));
    }

    // FR-30: sách không tồn tại là 404, thiếu bookId là lỗi dữ liệu.
    @Test
    void unknownBookIsNotFound() throws Exception {
        insertReader("toi", account);

        reserve(token, 999_999_999L).andExpect(status().isNotFound());
        getJson("/api/books/999999999/reservation-eligibility", token)
                .andExpect(status().isNotFound());
        postJson("/api/me/reservations", token, "{}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    // FR-30, NFR-05: chỉ thấy đặt trước của mình, mới nhất trước.
    @Test
    void myListHasOnlyMyReservationsNewestFirst() throws Exception {
        long first = bookWithNoFreeCopy("R-40");
        long second = bookWithNoFreeCopy("R-41");
        long me = insertReader("toi", account);
        long older = insertWaiting(me, first, 60);
        long newer = insertWaiting(me, second, 5);
        insertWaiting(reader("khac"), first, 90);

        getJson("/api/me/reservations", token)
                .andExpect(jsonPath("$.totalItems").value(2))
                .andExpect(jsonPath("$.items[0].id").value(newer))
                .andExpect(jsonPath("$.items[1].id").value(older))
                .andExpect(jsonPath("$.items[1].queuePosition").value(2));
    }

    // FR-30, FR-31: bỏ lượt đang giữ sách thì người kế được giữ ngay; hủy lần nữa bị từ chối.
    @Test
    void cancellingAHeldBookPassesItOn() throws Exception {
        long copy = insertCopy("R-50", "AVAILABLE");
        long mine = insertReady(insertReader("toi", account), copy, today().plusDays(1));
        long next = reader("sau");
        long nextId = insertWaiting(next, bookOf(copy), 5);

        cancel(token, mine)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"))
                .andExpect(jsonPath("$.holdUntil").isEmpty());

        assertThat(statusOf(nextId)).isEqualTo("READY");
        assertThat(heldCopyOf(nextId)).isEqualTo(copy);
        assertThat(notifiedReaders()).containsExactly(next);
        assertThat(jdbc.queryForObject("SELECT action FROM audit_log", String.class))
                .isEqualTo("CANCEL");
        assertThat(brokenInvariants()).isEmpty();
        cancel(token, mine)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("RESERVATION_NOT_ACTIVE"));
        assertThat(statusOf(nextId)).isEqualTo("READY");
    }

    // FR-30: hủy khi đang chờ không đụng tới sách của người đang giữ.
    @Test
    void cancellingAWaitingReservationLeavesTheCopyAlone() throws Exception {
        long copy = insertCopy("R-60", "AVAILABLE");
        long holderId = insertReady(reader("giu"), copy, today());
        long mine = insertWaiting(insertReader("toi", account), bookOf(copy), 5);

        cancel(token, mine).andExpect(status().isOk());

        assertThat(statusOf(holderId)).isEqualTo("READY");
        assertThat(copyStatus(copy)).isEqualTo("RESERVED");
    }

    // NFR-05: của người khác và không tồn tại trả lời như nhau, không đổi gì.
    @Test
    void anothersReservationIsNotFound() throws Exception {
        long book = bookWithNoFreeCopy("R-70");
        long theirs = insertWaiting(reader("khac"), book, 5);
        cancel(token, theirs).andExpect(status().isNotFound());
        insertReader("toi", account);

        cancel(token, theirs).andExpect(status().isNotFound());
        cancel(token, 999_999_999L).andExpect(status().isNotFound());

        assertThat(statusOf(theirs)).isEqualTo("WAITING");
    }

    // FR-30, FR-31, NFR-10: đặt đúng lúc bản cuối được trả. Đặt trước thì được giữ ngay khi trả;
    // trả trước thì được bảo sách còn. Không bao giờ có người chờ cạnh bản sẵn sàng.
    @Test
    void reserveArrivingBeforeTheLastReturnIsServedByIt() throws Exception {
        long copy = insertCopy("R-80", "AVAILABLE");
        long item = lend(reader("muon"), copy);
        insertReader("toi", account);

        List<String> results =
                whileBookLocked(
                        bookOf(copy), () -> reserve(token, bookOf(copy)), () -> giveBack(item));

        assertThat(results).containsExactly("201", "200");
        assertThat(jdbc.queryForObject("SELECT status FROM reservation", String.class))
                .isEqualTo("READY");
        assertThat(brokenInvariants()).isEmpty();
    }

    @Test
    void reserveArrivingAfterTheLastReturnIsRefused() throws Exception {
        long copy = insertCopy("R-81", "AVAILABLE");
        long item = lend(reader("muon"), copy);
        insertReader("toi", account);

        List<String> results =
                whileBookLocked(
                        bookOf(copy), () -> giveBack(item), () -> reserve(token, bookOf(copy)));

        assertThat(results).containsExactly("200", "400 RESERVE_NOT_ALLOWED");
        assertThat(copyStatus(copy)).isEqualTo("AVAILABLE");
        assertThat(brokenInvariants()).isEmpty();
    }

    // FR-30, NFR-10: bấm đặt hai lần chỉ thành một lượt.
    @Test
    void doublePressReservesOnce() throws Exception {
        long book = bookWithNoFreeCopy("R-90");
        insertReader("toi", account);

        // Lần sau dừng ở khóa độc giả, lần trước dừng ở khóa đầu sách.
        List<String> results =
                whileBookLocked(book, () -> reserve(token, book), () -> reserve(token, book));

        assertThat(results).containsExactlyInAnyOrder("201", "400 RESERVE_NOT_ALLOWED");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM reservation", Integer.class))
                .isEqualTo(1);
    }

    private long bookWithNoFreeCopy(String barcode) {
        return bookOf(insertCopy(barcode, "DAMAGED"));
    }
}
