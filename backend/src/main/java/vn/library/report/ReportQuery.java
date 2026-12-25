package vn.library.report;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import vn.library.common.TimeConfig;
import vn.library.fine.FineStatus;
import vn.library.fine.FineType;

/** Dòng dữ liệu của ba báo cáo (FR-38), mỗi báo cáo một câu lệnh. */
@Repository
class ReportQuery {

    private static final String LOAN_ITEMS =
            "SELECT l.id AS loan_id, r.card_number, r.full_name, b.title, bc.barcode,"
                    + " l.borrowed_date, li.due_date, li.returned_at, li.return_condition"
                    + " FROM loan_item li JOIN loan l ON l.id = li.loan_id"
                    + " JOIN reader r ON r.id = l.reader_id"
                    + " JOIN book_copy bc ON bc.id = li.copy_id"
                    + " JOIN book b ON b.id = bc.book_id";

    private static final String LOANS_IN_PERIOD =
            LOAN_ITEMS
                    + " WHERE l.borrowed_date BETWEEN :from AND :to"
                    + " OR li.returned_at >= :start AND li.returned_at < :end"
                    + " ORDER BY l.borrowed_date, l.id, li.id";

    private static final String OVERDUE_ITEMS =
            LOAN_ITEMS
                    + " WHERE li.returned_at IS NULL AND li.due_date < :today"
                    + " ORDER BY li.due_date, li.id";

    private static final String FINES_IN_PERIOD =
            "SELECT f.id, r.card_number, r.full_name, b.title, f.type, f.amount, f.status,"
                    + " f.created_at, f.paid_at, f.paid_by"
                    + " FROM fine f JOIN loan_item li ON li.id = f.loan_item_id"
                    + " JOIN loan l ON l.id = li.loan_id"
                    + " JOIN reader r ON r.id = l.reader_id"
                    + " JOIN book_copy bc ON bc.id = li.copy_id"
                    + " JOIN book b ON b.id = bc.book_id"
                    + " WHERE f.created_at >= :start AND f.created_at < :end"
                    + " ORDER BY f.created_at, f.id";

    /** {@code returnedOn} và {@code returnCondition} là null khi chưa trả. */
    record LoanRow(
            long loanId,
            String cardNumber,
            String readerName,
            String bookTitle,
            String barcode,
            LocalDate borrowedDate,
            LocalDate dueDate,
            LocalDate returnedOn,
            String returnCondition) {}

    /** Ngày tính theo giờ Việt Nam; {@code paidOn}, {@code paidBy} là null khi chưa thu. */
    record FineRow(
            long id,
            String cardNumber,
            String readerName,
            String bookTitle,
            FineType type,
            long amount,
            FineStatus status,
            LocalDate createdOn,
            LocalDate paidOn,
            String paidBy) {}

    private final JdbcClient jdbc;

    ReportQuery(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Lượt mượn có ngày mượn hoặc ngày trả nằm trong kỳ. */
    List<LoanRow> loans(LocalDate from, LocalDate to) {
        return loanRows(
                jdbc.sql(LOANS_IN_PERIOD)
                        .param("from", from)
                        .param("to", to)
                        .param("start", startOfDay(from))
                        .param("end", startOfDay(to.plusDays(1))));
    }

    /** Lượt chưa trả đã qua hạn tính tới {@code today}, hạn cũ nhất trước. */
    List<LoanRow> overdue(LocalDate today) {
        return loanRows(jdbc.sql(OVERDUE_ITEMS).param("today", today));
    }

    /** Khoản phạt phát sinh trong kỳ. */
    List<FineRow> fines(LocalDate from, LocalDate to) {
        return jdbc.sql(FINES_IN_PERIOD)
                .param("start", startOfDay(from))
                .param("end", startOfDay(to.plusDays(1)))
                .query(
                        (rs, row) ->
                                new FineRow(
                                        rs.getLong("id"),
                                        rs.getString("card_number"),
                                        rs.getString("full_name"),
                                        rs.getString("title"),
                                        FineType.valueOf(rs.getString("type")),
                                        rs.getLong("amount"),
                                        FineStatus.valueOf(rs.getString("status")),
                                        vietnamDate(
                                                rs.getObject("created_at", OffsetDateTime.class)),
                                        vietnamDate(rs.getObject("paid_at", OffsetDateTime.class)),
                                        rs.getString("paid_by")))
                .list();
    }

    private static List<LoanRow> loanRows(JdbcClient.StatementSpec statement) {
        return statement
                .query(
                        (rs, row) ->
                                new LoanRow(
                                        rs.getLong("loan_id"),
                                        rs.getString("card_number"),
                                        rs.getString("full_name"),
                                        rs.getString("title"),
                                        rs.getString("barcode"),
                                        rs.getObject("borrowed_date", LocalDate.class),
                                        rs.getObject("due_date", LocalDate.class),
                                        vietnamDate(
                                                rs.getObject("returned_at", OffsetDateTime.class)),
                                        rs.getString("return_condition")))
                .list();
    }

    private static OffsetDateTime startOfDay(LocalDate date) {
        return date.atStartOfDay(TimeConfig.VIETNAM_ZONE).toOffsetDateTime();
    }

    private static LocalDate vietnamDate(OffsetDateTime time) {
        return time == null ? null : time.atZoneSameInstant(TimeConfig.VIETNAM_ZONE).toLocalDate();
    }
}
