package vn.library.reservation;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import vn.library.catalog.CopyCirculation;

/**
 * Kết thúc đặt trước quá hạn giữ và chuyển sách cho người kế tiếp (FR-31). Mỗi đầu sách một giao
 * dịch: một đầu sách lỗi không chặn đầu sách khác. Không có người dùng nên không ghi nhật ký.
 */
@Component
class ReservationExpiryJob {

    private static final Logger log = LoggerFactory.getLogger(ReservationExpiryJob.class);

    private final JdbcClient jdbc;
    private final CopyCirculation circulation;
    private final TransactionTemplate transaction;
    private final Clock clock;
    private final boolean enabled;

    ReservationExpiryJob(
            JdbcClient jdbc,
            CopyCirculation circulation,
            PlatformTransactionManager transactionManager,
            Clock clock,
            @Value("${app.reservation.expiry.enabled:true}") boolean enabled) {
        this.jdbc = jdbc;
        this.circulation = circulation;
        this.transaction = new TransactionTemplate(transactionManager);
        this.clock = clock;
        this.enabled = enabled;
    }

    /** Lịch chạy. Tắt bằng {@code app.reservation.expiry.enabled=false}. */
    @Scheduled(cron = "${app.reservation.expiry.cron:0 5 0 * * *}", zone = "Asia/Ho_Chi_Minh")
    void runOnSchedule() {
        if (!enabled) {
            return;
        }
        int expired = expireOverdueHolds();
        if (expired > 0) {
            log.info("Đã hết hạn giữ {} đặt trước", expired);
        }
    }

    /** Trả số đặt trước vừa hết hạn. Chạy lại không đổi gì. */
    int expireOverdueHolds() {
        LocalDate today = LocalDate.now(clock);
        List<Long> bookIds =
                jdbc.sql(
                                "SELECT DISTINCT book_id FROM reservation"
                                        + " WHERE status = 'READY' AND hold_until < ?"
                                        + " ORDER BY book_id")
                        .param(today)
                        .query(Long.class)
                        .list();
        int expired = 0;
        for (long bookId : bookIds) {
            try {
                expired += transaction.execute(status -> expire(bookId, today));
            } catch (RuntimeException e) {
                // Còn nguyên READY nên lần chạy sau làm lại.
                log.error("Không kết thúc được đặt trước quá hạn của đầu sách {}", bookId, e);
            }
        }
        return expired;
    }

    private int expire(long bookId, LocalDate today) {
        circulation.lockBook(bookId);
        // Câu lệnh riêng sau khi khóa: lượt vừa được mượn hay hủy thì không còn READY.
        List<Long> freed =
                jdbc.sql(
                                "UPDATE reservation SET status = 'EXPIRED', updated_at = now()"
                                        + " WHERE book_id = ? AND status = 'READY'"
                                        + " AND hold_until < ? RETURNING copy_id")
                        .params(bookId, today)
                        .query(Long.class)
                        .list();
        circulation.release(bookId, freed);
        return freed.size();
    }
}
