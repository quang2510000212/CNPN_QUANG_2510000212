package vn.library.notification;

import java.time.LocalDate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Chỗ duy nhất tạo thông báo cho độc giả (FR-31, FR-41), trong cùng giao dịch với nghiệp vụ. Khóa
 * ngoại giữ khóa {@code FOR KEY SHARE} trên dòng độc giả, nên nơi khóa độc giả trước đầu sách phải
 * dùng {@code FOR NO KEY UPDATE} để không khóa chéo (NFR-10).
 */
@Component
@Transactional(propagation = Propagation.MANDATORY)
public class NotificationSender {

    private final JdbcClient jdbc;

    NotificationSender(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Sách đặt trước đã sẵn sàng (FR-31). */
    public void sendReservationReady(long readerId, String title, String content) {
        jdbc.sql(
                        "INSERT INTO notification (reader_id, type, title, content)"
                                + " VALUES (?, ?, ?, ?)")
                .params(readerId, NotificationType.RESERVATION_READY.name(), title, content)
                .update();
    }

    /**
     * Nhắc hạn trả của một lượt mượn. Trả {@code false} nếu đã nhắc loại này cho đúng hạn trả này,
     * khi đó không gửi email nữa.
     */
    public boolean sendDueReminder(
            long readerId,
            long loanItemId,
            NotificationType type,
            LocalDate dueDate,
            String title,
            String content) {
        return jdbc.sql(
                                "INSERT INTO notification"
                                        + " (reader_id, loan_item_id, type, due_date, title,"
                                        + " content) VALUES (?, ?, ?, ?, ?, ?)"
                                        + " ON CONFLICT (loan_item_id, type, due_date) DO NOTHING")
                        .params(readerId, loanItemId, type.name(), dueDate, title, content)
                        .update()
                == 1;
    }
}
