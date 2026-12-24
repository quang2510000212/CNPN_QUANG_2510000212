package vn.library.fine;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import vn.library.common.LikePattern;
import vn.library.common.PageResponse;
import vn.library.reader.ReaderRef;

/** Bảng {@code fine}. */
@Repository
public class FineRepository {

    private static final String FROM =
            " FROM fine f JOIN loan_item li ON li.id = f.loan_item_id"
                    + " JOIN loan l ON l.id = li.loan_id JOIN reader r ON r.id = l.reader_id"
                    + " JOIN book_copy c ON c.id = li.copy_id JOIN book b ON b.id = c.book_id";

    private static final String SELECT =
            "SELECT f.id, f.type, f.amount, f.status, f.created_at, f.paid_at, f.paid_by,"
                    + " r.id AS reader_id, r.card_number, r.full_name,"
                    + " b.id AS book_id, b.title, c.barcode"
                    + FROM;

    private final JdbcClient jdbc;

    FineRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Khoản mới luôn chưa thu; trả mã khoản phạt. */
    public long insert(long loanItemId, FineType type, long amount) {
        return jdbc.sql(
                        "INSERT INTO fine (loan_item_id, type, amount)"
                                + " VALUES (:loanItemId, :type, :amount) RETURNING id")
                .param("loanItemId", loanItemId)
                .param("type", type.name())
                .param("amount", amount)
                .query(Long.class)
                .single();
    }

    /**
     * Chỉ đổi khoản còn chưa thu; hai người thu cùng lúc thì người sau không trúng dòng nào.
     *
     * @return false nếu không có khoản chưa thu mang mã này
     */
    boolean markPaid(long id, Instant paidAt, String paidBy) {
        return jdbc.sql(
                                "UPDATE fine SET status = 'PAID', paid_at = :paidAt, paid_by = :paidBy,"
                                        + " updated_at = now() WHERE id = :id AND status = 'UNPAID'")
                        .param("paidAt", paidAt.atOffset(ZoneOffset.UTC))
                        .param("paidBy", paidBy)
                        .param("id", id)
                        .update()
                == 1;
    }

    public List<FineResponse> findByIds(Collection<Long> ids) {
        return jdbc.sql(SELECT + " WHERE f.id = ANY(CAST(:ids AS bigint[])) ORDER BY f.id")
                .param("ids", ids.toArray(Long[]::new))
                .query((rs, row) -> map(rs))
                .list();
    }

    /** Tổng tiền các khoản chưa thu của một độc giả (FR-32). */
    public long totalUnpaid(long readerId) {
        return jdbc.sql(
                        "SELECT COALESCE(sum(f.amount), 0)"
                                + FROM
                                + " WHERE r.id = :readerId AND f.status = 'UNPAID'")
                .param("readerId", readerId)
                .query(Long.class)
                .single();
    }

    /** Mới nhất trước; cùng thời điểm thì id lớn hơn trước để dòng không nhảy giữa các trang. */
    public PageResponse<FineResponse> search(FineFilter filter, Pageable page) {
        StringBuilder where = new StringBuilder(" WHERE 1 = 1");
        Map<String, Object> params = new HashMap<>();
        if (filter.readerId() != null) {
            where.append(" AND r.id = :readerId");
            params.put("readerId", filter.readerId());
        }
        if (filter.status() != null) {
            where.append(" AND f.status = :status");
            params.put("status", filter.status().name());
        }
        if (filter.readerQuery() != null && !filter.readerQuery().isBlank()) {
            where.append(
                    " AND (lower(r.full_name) LIKE lower(:readerQuery) ESCAPE '\\'"
                            + " OR lower(r.card_number) LIKE lower(:readerQuery) ESCAPE '\\'"
                            + " OR lower(r.email) LIKE lower(:readerQuery) ESCAPE '\\')");
            params.put("readerQuery", LikePattern.contains(filter.readerQuery()));
        }
        long total =
                jdbc.sql("SELECT count(*)" + FROM + where)
                        .params(params)
                        .query(Long.class)
                        .single();
        List<FineResponse> items =
                jdbc.sql(
                                SELECT
                                        + where
                                        + " ORDER BY f.created_at DESC, f.id DESC"
                                        + " LIMIT :limit OFFSET :offset")
                        .params(params)
                        .param("limit", page.getPageSize())
                        .param("offset", page.getOffset())
                        .query((rs, row) -> map(rs))
                        .list();
        return PageResponse.of(items, page.getPageNumber(), page.getPageSize(), total);
    }

    private static FineResponse map(ResultSet rs) throws SQLException {
        return new FineResponse(
                rs.getLong("id"),
                new ReaderRef(
                        rs.getLong("reader_id"),
                        rs.getString("card_number"),
                        rs.getString("full_name")),
                new FineResponse.FinedBook(rs.getLong("book_id"), rs.getString("title")),
                rs.getString("barcode"),
                FineType.valueOf(rs.getString("type")),
                rs.getLong("amount"),
                FineStatus.valueOf(rs.getString("status")),
                instant(rs, "created_at"),
                instant(rs, "paid_at"),
                rs.getString("paid_by"));
    }

    private static Instant instant(ResultSet rs, String column) throws SQLException {
        OffsetDateTime value = rs.getObject(column, OffsetDateTime.class);
        return value == null ? null : value.toInstant();
    }
}
