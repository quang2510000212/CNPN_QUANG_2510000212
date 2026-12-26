package vn.library.notification;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.transaction.support.TransactionTemplate;
import vn.library.loan.LoanTestSupport;

/** Phần nền của đặt trước và thông báo: ràng buộc chặn cuối và chống nhắc trùng. */
class NotificationSchemaTest extends LoanTestSupport {

    @Autowired private NotificationSender notifications;
    @Autowired private TransactionTemplate transactions;

    // FR-41: chạy lại trong ngày không nhắc trùng, nhưng gia hạn xong phải nhắc theo hạn mới.
    @Test
    void sameReminderIsStoredOncePerDueDate() {
        long readerId = insertReader("nhac", null);
        long itemId = insertOpenLoanItem(readerId, "NOTI-1", today().plusDays(2));

        assertThat(remind(readerId, itemId, today().plusDays(2))).isTrue();
        assertThat(remind(readerId, itemId, today().plusDays(2))).isFalse();
        assertThat(remind(readerId, itemId, today().plusDays(16))).isTrue();
    }

    // FR-30: một người không có hai lượt đặt còn hiệu lực cho cùng đầu sách, kể cả khi service sai.
    @Test
    void databaseRejectsSecondActiveReservationOfSameBook() {
        long readerId = insertReader("dat", null);
        long bookId = bookOf(insertCopy("NOTI-2", "BORROWED"));
        String insert = "INSERT INTO reservation (reader_id, book_id) VALUES (?, ?)";
        jdbc.update(insert, readerId, bookId);

        assertThatThrownBy(() -> jdbc.update(insert, readerId, bookId))
                .isInstanceOf(DuplicateKeyException.class);

        jdbc.update("UPDATE reservation SET status = 'CANCELLED'");
        assertThat(jdbc.update(insert, readerId, bookId)).isEqualTo(1);
    }

    // FR-31: lượt sẵn sàng mà không rõ giữ bản nào, tới ngày nào thì sách sẽ kẹt mãi.
    @Test
    void readyReservationNeedsCopyAndHoldDate() {
        long readerId = insertReader("giu", null);
        long bookId = bookOf(insertCopy("NOTI-3", "BORROWED"));

        assertThatThrownBy(
                        () ->
                                jdbc.update(
                                        "INSERT INTO reservation (reader_id, book_id, status)"
                                                + " VALUES (?, ?, 'READY')",
                                        readerId,
                                        bookId))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    private boolean remind(long readerId, long itemId, LocalDate dueDate) {
        return transactions.execute(
                status ->
                        notifications.sendDueReminder(
                                readerId,
                                itemId,
                                NotificationType.DUE_SOON,
                                dueDate,
                                "Sắp đến hạn trả",
                                "Nội dung"));
    }

    private long bookOf(long copyId) {
        return jdbc.queryForObject(
                "SELECT book_id FROM book_copy WHERE id = ?", Long.class, copyId);
    }
}
