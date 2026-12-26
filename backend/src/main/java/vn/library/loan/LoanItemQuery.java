package vn.library.loan;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Collection;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import vn.library.common.PageResponse;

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

    /**
     * Lượt mượn của một độc giả. Đang mượn: đến hạn sớm đứng trước; còn lại: mới trả đứng trước.
     *
     * @param status null là tất cả
     */
    PageResponse<LoanItemResponse> findByReader(long readerId, LoanStatus status, Pageable page) {
        LocalDate today = LocalDate.now(clock);
        String where = " WHERE l.reader_id = :readerId";
        String order = " ORDER BY li.returned_at DESC, li.id DESC";
        if (status == LoanStatus.OPEN) {
            where += " AND li.returned_at IS NULL";
            order = " ORDER BY li.due_date, li.id";
        } else if (status == LoanStatus.RETURNED) {
            where += " AND li.returned_at IS NOT NULL";
        }
        long total =
                jdbc.sql(
                                "SELECT count(*) FROM loan_item li"
                                        + " JOIN loan l ON l.id = li.loan_id"
                                        + where)
                        .param("readerId", readerId)
                        .query(Long.class)
                        .single();
        List<LoanItemResponse> items =
                jdbc.sql(SELECT + where + order + " LIMIT :limit OFFSET :offset")
                        .param("readerId", readerId)
                        .param("limit", page.getPageSize())
                        .param("offset", page.getOffset())
                        .query((rs, row) -> map(rs, today))
                        .list();
        return PageResponse.of(items, page.getPageNumber(), page.getPageSize(), total);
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
