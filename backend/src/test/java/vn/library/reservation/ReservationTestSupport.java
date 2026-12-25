package vn.library.reservation;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import vn.library.loan.LoanTestSupport;

/** Dữ liệu đặt trước cho test. {@link LoanTestSupport} đã dọn bảng {@code reservation}. */
abstract class ReservationTestSupport extends LoanTestSupport {

    protected long reader(String localPart) {
        return insertReader(localPart, UUID.randomUUID());
    }

    protected long bookOf(long copyId) {
        return jdbc.queryForObject(
                "SELECT book_id FROM book_copy WHERE id = ?", Long.class, copyId);
    }

    protected long addCopy(long bookId, String barcode, String status) {
        return jdbc.queryForObject(
                "INSERT INTO book_copy (book_id, barcode, status) VALUES (?, ?, ?) RETURNING id",
                Long.class,
                bookId,
                barcode,
                status);
    }

    /** Lượt mượn đang mở của một bản sao đã có; trả mã lượt mượn. */
    protected long lend(long readerId, long copyId) {
        jdbc.update("UPDATE book_copy SET status = 'BORROWED' WHERE id = ?", copyId);
        long loanId =
                jdbc.queryForObject(
                        "INSERT INTO loan (reader_id, borrowed_date, created_by)"
                                + " VALUES (?, ?, 'thuthu01') RETURNING id",
                        Long.class,
                        readerId,
                        today());
        return jdbc.queryForObject(
                "INSERT INTO loan_item (loan_id, copy_id, due_date) VALUES (?, ?, ?) RETURNING id",
                Long.class,
                loanId,
                copyId,
                today().plusDays(14));
    }

    /** Người chờ; {@code minutesAgo} lớn hơn là đặt trước, đứng trước trong hàng. */
    protected long insertWaiting(long readerId, long bookId, int minutesAgo) {
        return jdbc.queryForObject(
                "INSERT INTO reservation (reader_id, book_id, created_at)"
                        + " VALUES (?, ?, now() - make_interval(mins => ?)) RETURNING id",
                Long.class,
                readerId,
                bookId,
                minutesAgo);
    }

    /** Đặt trước đang giữ {@code copyId}; bản sao chuyển sang RESERVED. */
    protected long insertReady(long readerId, long copyId, LocalDate holdUntil) {
        jdbc.update("UPDATE book_copy SET status = 'RESERVED' WHERE id = ?", copyId);
        return jdbc.queryForObject(
                "INSERT INTO reservation (reader_id, book_id, copy_id, status, hold_until,"
                        + " created_at) VALUES (?, ?, ?, 'READY', ?, now() - interval '1 day')"
                        + " RETURNING id",
                Long.class,
                readerId,
                bookOf(copyId),
                copyId,
                holdUntil);
    }

    protected String statusOf(long reservationId) {
        return jdbc.queryForObject(
                "SELECT status FROM reservation WHERE id = ?", String.class, reservationId);
    }

    protected Long heldCopyOf(long reservationId) {
        return jdbc.queryForObject(
                "SELECT copy_id FROM reservation WHERE id = ?", Long.class, reservationId);
    }

    protected LocalDate holdUntilOf(long reservationId) {
        return jdbc.queryForObject(
                "SELECT hold_until FROM reservation WHERE id = ?", LocalDate.class, reservationId);
    }

    protected String copyStatus(long copyId) {
        return jdbc.queryForObject(
                "SELECT status FROM book_copy WHERE id = ?", String.class, copyId);
    }

    /** Ai được báo sách sẵn sàng, theo thứ tự báo. */
    protected List<Long> notifiedReaders() {
        return jdbc.queryForList(
                "SELECT reader_id FROM notification WHERE type = 'RESERVATION_READY' ORDER BY id",
                Long.class);
    }

    /** Bất biến của ERD mục 4: phải đúng sau mọi thao tác, kể cả đồng thời. */
    protected List<String> brokenInvariants() {
        return jdbc.queryForList(
                "SELECT 'có người chờ mà còn bản sẵn sàng: sách ' || rv.book_id"
                        + " FROM reservation rv WHERE rv.status = 'WAITING' AND EXISTS"
                        + " (SELECT 1 FROM book_copy c WHERE c.book_id = rv.book_id"
                        + " AND c.status = 'AVAILABLE')"
                        + " UNION ALL SELECT 'bản RESERVED không giữ cho ai: ' || c.id"
                        + " FROM book_copy c WHERE c.status = 'RESERVED' AND NOT EXISTS"
                        + " (SELECT 1 FROM reservation rv WHERE rv.copy_id = c.id"
                        + " AND rv.status = 'READY')"
                        + " UNION ALL SELECT 'READY mà bản sao không RESERVED: ' || rv.id"
                        + " FROM reservation rv JOIN book_copy c ON c.id = rv.copy_id"
                        + " WHERE rv.status = 'READY' AND c.status <> 'RESERVED'"
                        + " UNION ALL SELECT 'BORROWED lệch với lượt mượn: ' || c.id"
                        + " FROM book_copy c WHERE (c.status = 'BORROWED') <> EXISTS"
                        + " (SELECT 1 FROM loan_item li WHERE li.copy_id = c.id"
                        + " AND li.returned_at IS NULL)",
                String.class);
    }
}
