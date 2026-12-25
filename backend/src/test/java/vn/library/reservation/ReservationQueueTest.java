package vn.library.reservation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** FR-31: hàng đợi và hết hạn giữ; FR-27: danh sách đặt trước cho thủ thư. */
class ReservationQueueTest extends ReservationTestSupport {

    @Autowired private ReservationExpiryJob expiryJob;

    @AfterEach
    void dropFailureTrigger() {
        jdbc.execute("DROP TRIGGER IF EXISTS fail_expiry ON reservation");
        jdbc.execute("DROP FUNCTION IF EXISTS fail_expiry()");
    }

    // FR-31: hai cuốn cùng trả thì hai người đứng đầu mỗi người một cuốn, theo lúc đặt chứ không
    // theo lúc tạo hồ sơ; người thứ ba lên đầu hàng và chưa được báo.
    @Test
    void returnedCopiesGoToWaitersInTheOrderTheyReserved() throws Exception {
        long first = insertCopy("Q-1", "AVAILABLE");
        long book = bookOf(first);
        long second = addCopy(book, "Q-2", "AVAILABLE");
        long borrower = reader("muon");
        long item1 = lend(borrower, first);
        long item2 = lend(borrower, second);
        long late = reader("sau");
        long early = reader("truoc");
        long middle = reader("giua");
        long lateId = insertWaiting(late, book, 1);
        long earlyId = insertWaiting(early, book, 30);
        long middleId = insertWaiting(middle, book, 10);

        postJson(
                        "/api/returns",
                        librarian,
                        "{\"items\":[{\"loanItemId\":"
                                + item1
                                + ",\"condition\":\"GOOD\"},{\"loanItemId\":"
                                + item2
                                + ",\"condition\":\"GOOD\"}]}")
                .andExpect(status().isOk());

        assertThat(heldCopyOf(earlyId)).isEqualTo(first);
        assertThat(heldCopyOf(middleId)).isEqualTo(second);
        assertThat(statusOf(lateId)).isEqualTo("WAITING");
        assertThat(holdUntilOf(earlyId)).isEqualTo(today().plusDays(3));
        assertThat(List.of(copyStatus(first), copyStatus(second))).containsOnly("RESERVED");
        assertThat(notifiedReaders()).containsExactly(early, middle);
        assertThat(brokenInvariants()).isEmpty();
    }

    // FR-31, FR-14: bản mới nhập hoặc sửa về sẵn sàng cũng thuộc về người chờ, và API trả đúng
    // trạng thái thật để thủ thư biết phải cất riêng.
    @Test
    void newAndRepairedCopiesAreReservedForWaiters() throws Exception {
        long damaged = insertCopy("Q-10", "DAMAGED");
        long book = bookOf(damaged);
        long firstId = insertWaiting(reader("mot"), book, 20);
        long secondId = insertWaiting(reader("hai"), book, 10);

        postJson("/api/books/" + book + "/copies", librarian, "{\"barcode\":\"Q-11\"}")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("RESERVED"));
        putJson("/api/copies/" + damaged, librarian, "{\"status\":\"AVAILABLE\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESERVED"));

        assertThat(statusOf(firstId)).isEqualTo("READY");
        assertThat(heldCopyOf(secondId)).isEqualTo(damaged);
        assertThat(brokenInvariants()).isEmpty();
        // Hết người chờ thì bản tiếp theo lên kệ như thường.
        postJson("/api/books/" + book + "/copies", librarian, "{\"barcode\":\"Q-12\"}")
                .andExpect(jsonPath("$.status").value("AVAILABLE"));
    }

    // FR-27: mới nhất trước; vị trí tính trên cả hàng đợi chứ không trên trang đang xem; hạn giữ
    // chỉ có ở lượt đang giữ sách.
    @Test
    void listShowsPositionsFromTheWholeQueue() throws Exception {
        long copy = insertCopy("Q-20", "AVAILABLE");
        long book = bookOf(copy);
        long holder = reader("giu");
        long readyId = insertReady(holder, copy, today().plusDays(2));
        long firstId = insertWaiting(reader("mot"), book, 30);
        long secondId = insertWaiting(reader("hai"), book, 20);

        getJson("/api/reservations?size=1", librarian)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalItems").value(3))
                .andExpect(jsonPath("$.items[0].id").value(secondId))
                .andExpect(jsonPath("$.items[0].queuePosition").value(2))
                .andExpect(jsonPath("$.items[0].holdUntil").isEmpty())
                .andExpect(jsonPath("$.items[0].book.id").value(book))
                .andExpect(jsonPath("$.items[0].book.title").value("Sách Q-20"))
                .andExpect(jsonPath("$.items[0].reader.cardNumber").isNotEmpty())
                .andExpect(
                        jsonPath("$.items[0].createdAt")
                                .value(org.hamcrest.Matchers.endsWith("+07:00")));
        getJson("/api/reservations?status=WAITING", librarian)
                .andExpect(jsonPath("$.totalItems").value(2))
                .andExpect(jsonPath("$.items[1].id").value(firstId))
                .andExpect(jsonPath("$.items[1].queuePosition").value(1));
        getJson("/api/reservations?status=READY", librarian)
                .andExpect(jsonPath("$.items[0].id").value(readyId))
                .andExpect(jsonPath("$.items[0].queuePosition").isEmpty())
                .andExpect(jsonPath("$.items[0].holdUntil").value(today().plusDays(2).toString()));
    }

    // FR-31, ERD mục 4: ngày cuối vẫn còn giữ, qua ngày mới hết hạn.
    @Test
    void theLastHoldDayIsNotExpired() {
        long copy = insertCopy("Q-30", "AVAILABLE");
        long id = insertReady(reader("giu"), copy, today());

        assertThat(expiryJob.expireOverdueHolds()).isZero();

        assertThat(statusOf(id)).isEqualTo("READY");
        assertThat(copyStatus(copy)).isEqualTo("RESERVED");
    }

    // FR-31: hết hạn thì người kế nhận hạn giữ tính từ hôm nay; thẻ khóa vẫn được giữ chỗ để còn
    // thời gian mở khóa; chạy lại không đổi gì.
    @Test
    void expiredHoldPassesToTheNextReaderEvenWithALockedCard() {
        long copy = insertCopy("Q-40", "AVAILABLE");
        long book = bookOf(copy);
        long expiredId = insertReady(reader("tre"), copy, today().minusDays(1));
        long next = reader("khoa");
        jdbc.update("UPDATE reader SET status = 'LOCKED' WHERE id = ?", next);
        long nextId = insertWaiting(next, book, 5);
        jdbc.update("UPDATE loan_rules SET hold_days = 5");

        assertThat(expiryJob.expireOverdueHolds()).isEqualTo(1);

        assertThat(statusOf(expiredId)).isEqualTo("EXPIRED");
        assertThat(statusOf(nextId)).isEqualTo("READY");
        assertThat(heldCopyOf(nextId)).isEqualTo(copy);
        assertThat(holdUntilOf(nextId)).isEqualTo(today().plusDays(5));
        assertThat(notifiedReaders()).containsExactly(next);

        assertThat(expiryJob.expireOverdueHolds()).isZero();
        assertThat(statusOf(nextId)).isEqualTo("READY");
        assertThat(notifiedReaders()).hasSize(1);
        assertThat(brokenInvariants()).isEmpty();
    }

    // FR-31: không còn ai chờ thì sách về lại kệ.
    @Test
    void expiredHoldWithNoOneWaitingFreesTheCopy() {
        long copy = insertCopy("Q-50", "AVAILABLE");
        insertReady(reader("tre"), copy, today().minusDays(2));

        expiryJob.expireOverdueHolds();

        assertThat(copyStatus(copy)).isEqualTo("AVAILABLE");
        assertThat(brokenInvariants()).isEmpty();
    }

    // FR-31: một đầu sách lỗi được làm lại lần sau, không kéo theo các đầu sách khác.
    @Test
    void oneFailingBookDoesNotStopTheOthers() {
        long broken = insertCopy("Q-60", "AVAILABLE");
        long fine = insertCopy("Q-61", "AVAILABLE");
        long brokenId = insertReady(reader("loi"), broken, today().minusDays(1));
        long fineId = insertReady(reader("tot"), fine, today().minusDays(1));
        jdbc.execute(
                "CREATE FUNCTION fail_expiry() RETURNS trigger LANGUAGE plpgsql AS"
                        + " $$ BEGIN RAISE EXCEPTION 'lỗi giả'; END $$");
        jdbc.execute(
                "CREATE TRIGGER fail_expiry BEFORE UPDATE ON reservation FOR EACH ROW"
                        + " WHEN (OLD.id = "
                        + brokenId
                        + ") EXECUTE FUNCTION fail_expiry()");

        assertThat(expiryJob.expireOverdueHolds()).isEqualTo(1);

        assertThat(statusOf(brokenId)).isEqualTo("READY");
        assertThat(statusOf(fineId)).isEqualTo("EXPIRED");
        assertThat(copyStatus(fine)).isEqualTo("AVAILABLE");
    }
}
