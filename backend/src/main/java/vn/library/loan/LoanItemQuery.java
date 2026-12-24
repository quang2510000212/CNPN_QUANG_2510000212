package vn.library.loan;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Collection;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Đọc lượt mượn thành dạng trả ra API; phần SELECT và ánh xạ dùng chung cho mọi danh sách. */
@Repository
public class LoanItemQuery {

    /** Bí danh: {@code li} lượt mượn, {@code l} phiếu, {@code c} bản sao, {@code b} sách. */
    static final String SELECT =
            "SELECT li.id, li.due_date, li.renewal_count, li.returned_at, li.return_condition,"
                    + " l.id AS loan_id, l.borrowed_date, c.barcode, b.id AS book_id, b.title,"
                    + " bc.version AS cover_version"
                    + " FROM loan_item li JOIN loan l ON l.id = li.loan_id"
                    + " JOIN book_copy c ON c.id = li.copy_id JOIN book b ON b.id = c.book_id"
                    + " LEFT JOIN book_cover bc ON bc.book_id = b.id";

    private final JdbcClient jdbc;
    private final Clock clock;

    LoanItemQuery(JdbcClient jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    public List<LoanItemResponse> findByIds(Collection<Long> ids) {
        LocalDate today = LocalDate.now(clock);
        return jdbc.sql(SELECT + " WHERE li.id = ANY(CAST(:ids AS bigint[])) ORDER BY li.id")
                .param("ids", ids.toArray(Long[]::new))
                .query((rs, row) -> map(rs, today))
                .list();
    }

    List<LoanItemResponse> findByLoan(long loanId) {
        LocalDate today = LocalDate.now(clock);
        return jdbc.sql(SELECT + " WHERE li.loan_id = :loanId ORDER BY li.id")
                .param("loanId", loanId)
                .query((rs, row) -> map(rs, today))
                .list();
    }

    static LoanItemResponse map(ResultSet rs, LocalDate today) throws SQLException {
        long bookId = rs.getLong("book_id");
        Long coverVersion = rs.getObject("cover_version", Long.class);
        LocalDate dueDate = rs.getObject("due_date", LocalDate.class);
        OffsetDateTime returnedAt = rs.getObject("returned_at", OffsetDateTime.class);
        Instant returnedInstant = returnedAt == null ? null : returnedAt.toInstant();
        String condition = rs.getString("return_condition");
        return new LoanItemResponse(
                rs.getLong("id"),
                new LoanItemResponse.LoanedBook(
                        bookId,
                        rs.getString("title"),
                        coverVersion == null
                                ? null
                                : "/api/books/" + bookId + "/cover?v=" + coverVersion),
                rs.getString("barcode"),
                rs.getObject("borrowed_date", LocalDate.class),
                dueDate,
                rs.getInt("renewal_count"),
                returnedInstant,
                condition == null ? null : ReturnCondition.valueOf(condition),
                OverdueDays.of(dueDate, returnedInstant, today));
    }
}
