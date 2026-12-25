package vn.library.loan;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import vn.library.reader.ReaderRef;

/** Truy vấn phục vụ nhận trả sách. */
@Repository
class ReturnRepository {

    record OpenLoanItem(long loanItemId, long loanId, ReaderRef reader) {}

    /** Phần không đổi của một lượt mượn, đọc được trước khi khóa. */
    record ReturnTarget(long loanItemId, long readerId, long copyId) {}

    /** Phần có thể đổi, chỉ tin được sau khi đã khóa dòng. */
    record LockedLoanItem(long id, LocalDate dueDate, boolean returned) {}

    private final JdbcClient jdbc;

    ReturnRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    List<ReturnTarget> findTargets(Collection<Long> loanItemIds) {
        return jdbc.sql(
                        "SELECT li.id, l.reader_id, li.copy_id"
                                + " FROM loan_item li JOIN loan l ON l.id = li.loan_id"
                                + " WHERE li.id = ANY(CAST(:ids AS bigint[]))")
                .param("ids", loanItemIds.toArray(Long[]::new))
                .query(
                        (rs, row) ->
                                new ReturnTarget(
                                        rs.getLong("id"),
                                        rs.getLong("reader_id"),
                                        rs.getLong("copy_id")))
                .list();
    }

    /** Khóa độc giả theo id tăng dần, cùng kiểu khóa với {@link BorrowerQuery#lock} (NFR-10). */
    void lockReaders(Collection<Long> readerIds) {
        jdbc.sql(
                        "SELECT id FROM reader WHERE id = ANY(CAST(:ids AS bigint[]))"
                                + " ORDER BY id FOR NO KEY UPDATE")
                .param("ids", readerIds.toArray(Long[]::new))
                .query(Long.class)
                .list();
    }

    List<LockedLoanItem> lockLoanItems(Collection<Long> loanItemIds) {
        return jdbc.sql(
                        "SELECT id, due_date, returned_at IS NOT NULL AS returned FROM loan_item"
                                + " WHERE id = ANY(CAST(:ids AS bigint[])) ORDER BY id FOR UPDATE")
                .param("ids", loanItemIds.toArray(Long[]::new))
                .query(
                        (rs, row) ->
                                new LockedLoanItem(
                                        rs.getLong("id"),
                                        rs.getObject("due_date", LocalDate.class),
                                        rs.getBoolean("returned")))
                .list();
    }

    void markReturned(
            long loanItemId, ReturnCondition condition, Instant returnedAt, String returnedBy) {
        jdbc.sql(
                        "UPDATE loan_item SET returned_at = :returnedAt,"
                                + " return_condition = :condition, returned_by = :returnedBy,"
                                + " updated_at = now() WHERE id = :id")
                .param("returnedAt", returnedAt.atOffset(ZoneOffset.UTC))
                .param("condition", condition.name())
                .param("returnedBy", returnedBy)
                .param("id", loanItemId)
                .update();
    }

    /** Nhiều nhất một kết quả: một bản sao chỉ có một lượt đang mở (NFR-10). */
    Optional<OpenLoanItem> findOpenByBarcode(String barcode) {
        return jdbc.sql(
                        "SELECT li.id, li.loan_id, r.id AS reader_id, r.card_number, r.full_name"
                                + " FROM loan_item li JOIN loan l ON l.id = li.loan_id"
                                + " JOIN reader r ON r.id = l.reader_id"
                                + " JOIN book_copy c ON c.id = li.copy_id"
                                + " WHERE c.barcode = :barcode AND li.returned_at IS NULL")
                .param("barcode", barcode)
                .query(
                        (rs, row) ->
                                new OpenLoanItem(
                                        rs.getLong("id"),
                                        rs.getLong("loan_id"),
                                        new ReaderRef(
                                                rs.getLong("reader_id"),
                                                rs.getString("card_number"),
                                                rs.getString("full_name"))))
                .optional();
    }
}
