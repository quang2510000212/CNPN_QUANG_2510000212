package vn.library.loan;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.library.common.BusinessException;
import vn.library.common.LikePattern;
import vn.library.common.PageResponse;
import vn.library.reader.ReaderRef;

/** Tra cứu phiếu mượn (FR-27). Trạng thái và quá hạn tính từ các lượt mượn, không lưu. */
@Service
class LoanQueryService {

    // Đếm mọi cuốn, cuốn chưa trả và cuốn quá hạn của từng phiếu trong cùng một câu lệnh.
    private static final String FROM =
            " FROM loan l JOIN reader r ON r.id = l.reader_id"
                    + " CROSS JOIN LATERAL (SELECT count(*) AS item_count,"
                    + " count(*) FILTER (WHERE returned_at IS NULL) AS open_count,"
                    + " count(*) FILTER (WHERE returned_at IS NULL AND due_date < :today)"
                    + " AS overdue_count FROM loan_item WHERE loan_id = l.id) i";

    private static final String SELECT =
            "SELECT l.id, l.borrowed_date, l.created_by, r.id AS reader_id, r.card_number,"
                    + " r.full_name, i.item_count, i.open_count, i.overdue_count"
                    + FROM;

    private final JdbcClient jdbc;
    private final LoanItemQuery loanItems;
    private final Clock clock;

    LoanQueryService(JdbcClient jdbc, LoanItemQuery loanItems, Clock clock) {
        this.jdbc = jdbc;
        this.loanItems = loanItems;
        this.clock = clock;
    }

    // Cùng ngày thì phiếu lập sau đứng trước, để dòng không nhảy giữa các trang.
    private static final String ORDER = " ORDER BY l.borrowed_date DESC, l.id DESC";

    /** Mệnh đề WHERE và tham số dùng chung cho danh sách và export (FR-27, FR-39). */
    private record Filter(String where, Map<String, Object> params) {}

    private Filter filter(String readerQuery, LoanStatus status, Boolean overdue) {
        Map<String, Object> params = new HashMap<>();
        params.put("today", LocalDate.now(clock));
        StringBuilder where = new StringBuilder(" WHERE 1 = 1");
        if (readerQuery != null && !readerQuery.isBlank()) {
            where.append(
                    " AND (lower(r.full_name) LIKE lower(:reader) ESCAPE '\\'"
                            + " OR lower(r.card_number) LIKE lower(:reader) ESCAPE '\\'"
                            + " OR lower(r.email) LIKE lower(:reader) ESCAPE '\\')");
            params.put("reader", LikePattern.contains(readerQuery));
        }
        if (status != null) {
            where.append(
                    status == LoanStatus.OPEN ? " AND i.open_count > 0" : " AND i.open_count = 0");
        }
        if (overdue != null) {
            where.append(overdue ? " AND i.overdue_count > 0" : " AND i.overdue_count = 0");
        }
        return new Filter(where.toString(), params);
    }

    /** Mọi phiếu khớp bộ lọc của danh sách, cùng thứ tự, không phân trang (FR-39). */
    List<LoanSummaryResponse> findAllMatching(
            String readerQuery, LoanStatus status, Boolean overdue) {
        Filter filter = filter(readerQuery, status, overdue);
        return jdbc.sql(SELECT + filter.where() + ORDER)
                .params(filter.params())
                .query((rs, row) -> map(rs))
                .list();
    }

    /** Mới nhất trước. Tham số lọc null hoặc trống là không lọc. */
    PageResponse<LoanSummaryResponse> search(
            String readerQuery, LoanStatus status, Boolean overdue, Pageable page) {
        Filter filter = filter(readerQuery, status, overdue);
        String where = filter.where();
        Map<String, Object> params = filter.params();
        long total =
                jdbc.sql("SELECT count(*)" + FROM + where)
                        .params(params)
                        .query(Long.class)
                        .single();
        List<LoanSummaryResponse> items =
                jdbc.sql(SELECT + where + ORDER + " LIMIT :limit OFFSET :offset")
                        .params(params)
                        .param("limit", page.getPageSize())
                        .param("offset", page.getOffset())
                        .query((rs, row) -> map(rs))
                        .list();
        return PageResponse.of(items, page.getPageNumber(), page.getPageSize(), total);
    }

    @Transactional(readOnly = true)
    LoanResponse get(long id) {
        LoanSummaryResponse loan =
                jdbc.sql(SELECT + " WHERE l.id = :id")
                        .param("today", LocalDate.now(clock))
                        .param("id", id)
                        .query((rs, row) -> map(rs))
                        .optional()
                        .orElseThrow(
                                () ->
                                        new BusinessException(
                                                HttpStatus.NOT_FOUND,
                                                "NOT_FOUND",
                                                "Không tìm thấy phiếu mượn"));
        return new LoanResponse(
                loan.id(),
                loan.reader(),
                loan.borrowedDate(),
                loan.createdBy(),
                loan.status(),
                loan.overdue(),
                loanItems.findByLoan(id));
    }

    private static LoanSummaryResponse map(ResultSet rs) throws SQLException {
        return new LoanSummaryResponse(
                rs.getLong("id"),
                new ReaderRef(
                        rs.getLong("reader_id"),
                        rs.getString("card_number"),
                        rs.getString("full_name")),
                rs.getObject("borrowed_date", LocalDate.class),
                rs.getString("created_by"),
                rs.getInt("open_count") > 0 ? LoanStatus.OPEN : LoanStatus.RETURNED,
                rs.getInt("overdue_count") > 0,
                rs.getInt("item_count"));
    }
}
