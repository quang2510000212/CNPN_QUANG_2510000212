package vn.library.reservation;

import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.library.loan.LoanRulesRepository;
import vn.library.notification.NotificationSender;

/**
 * Hàng đợi đặt trước (FR-31). Dòng {@code reservation} chỉ được đổi khi đang giữ khóa đầu sách
 * (NFR-10), nên mọi hàm ở đây chạy trong giao dịch của nơi gọi, sau khi đã khóa đầu sách.
 */
@Component
@Transactional(propagation = Propagation.MANDATORY)
public class ReservationQueue {

    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final JdbcClient jdbc;
    private final LoanRulesRepository loanRules;
    private final NotificationSender notifications;
    private final Clock clock;

    ReservationQueue(
            JdbcClient jdbc,
            LoanRulesRepository loanRules,
            NotificationSender notifications,
            Clock clock) {
        this.jdbc = jdbc;
        this.loanRules = loanRules;
        this.notifications = notifications;
        this.clock = clock;
    }

    /** Đầu sách còn người chờ, trong số đưa vào; một truy vấn cho cả lô. */
    public Set<Long> booksWithWaiting(Collection<Long> bookIds) {
        if (bookIds.isEmpty()) {
            return Set.of();
        }
        return Set.copyOf(
                jdbc.sql(
                                "SELECT DISTINCT book_id FROM reservation WHERE status = 'WAITING'"
                                        + " AND book_id = ANY(CAST(:ids AS bigint[]))")
                        .param("ids", bookIds.toArray(Long[]::new))
                        .query(Long.class)
                        .list());
    }

    /**
     * Chia các bản sao vừa rảnh cho người chờ, mỗi bản cho người đang đứng đầu hàng, và báo cho họ.
     * Trả những bản đã có người giữ; nơi gọi chuyển chúng sang {@code RESERVED}.
     */
    public List<Long> assign(long bookId, Collection<Long> copyIds) {
        List<Long> assigned = new ArrayList<>();
        LocalDate holdUntil = LocalDate.now(clock).plusDays(loanRules.current().holdDays());
        for (Long copyId : copyIds.stream().sorted().toList()) {
            Optional<Next> next = readyFirstWaiting(bookId, copyId, holdUntil);
            if (next.isEmpty()) {
                break;
            }
            notifications.sendReservationReady(
                    next.get().readerId(),
                    "Sách đặt trước đã sẵn sàng",
                    "Sách \""
                            + next.get().bookTitle()
                            + "\" đã sẵn sàng. Vui lòng đến mượn trước hết ngày "
                            + DATE.format(holdUntil)
                            + ".");
            assigned.add(copyId);
        }
        return assigned;
    }

    /** Bản sao đang giữ cho độc giả này mà còn trong hạn giữ; chỉ họ mượn được (FR-26). */
    public Set<Long> copiesHeldFor(long readerId) {
        return Set.copyOf(
                jdbc.sql(
                                "SELECT copy_id FROM reservation WHERE reader_id = ?"
                                        + " AND status = 'READY' AND hold_until >= ?")
                        .params(readerId, LocalDate.now(clock))
                        .query(Long.class)
                        .list());
    }

    /** Lượt giữ sách đã hoàn tất: đầu sách nào, đang giữ bản nào. */
    public record Fulfilled(long bookId, long copyId) {}

    /**
     * Độc giả vừa mượn các đầu sách này: lượt đang giữ sách của họ cho các đầu sách đó hoàn tất, dù
     * mượn đúng bản đang giữ hay bản khác (FR-26). Nơi gọi trả bản không được mượn về hàng đợi.
     */
    public List<Fulfilled> fulfil(long readerId, Collection<Long> bookIds) {
        return jdbc.sql(
                        "UPDATE reservation SET status = 'FULFILLED', updated_at = now()"
                                + " WHERE reader_id = :readerId AND status = 'READY'"
                                + " AND book_id = ANY(CAST(:ids AS bigint[]))"
                                + " RETURNING book_id, copy_id")
                .param("readerId", readerId)
                .param("ids", bookIds.toArray(Long[]::new))
                .query((rs, row) -> new Fulfilled(rs.getLong("book_id"), rs.getLong("copy_id")))
                .list();
    }

    private record Next(long readerId, String bookTitle) {}

    private Optional<Next> readyFirstWaiting(long bookId, long copyId, LocalDate holdUntil) {
        return jdbc.sql(
                        "UPDATE reservation SET status = 'READY', copy_id = :copyId,"
                                + " hold_until = :holdUntil, updated_at = now()"
                                + " WHERE id = (SELECT id FROM reservation"
                                + " WHERE book_id = :bookId AND status = 'WAITING'"
                                + " ORDER BY created_at, id LIMIT 1)"
                                + " RETURNING reader_id,"
                                + " (SELECT title FROM book WHERE id = :bookId) AS title")
                .param("copyId", copyId)
                .param("holdUntil", holdUntil)
                .param("bookId", bookId)
                .query((rs, row) -> new Next(rs.getLong("reader_id"), rs.getString("title")))
                .optional();
    }
}
