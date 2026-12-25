package vn.library.reservation;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import vn.library.common.PageResponse;
import vn.library.reader.ReaderRef;

/** Đọc đặt trước thành dạng trả ra API (FR-27, FR-30). */
@Service
class ReservationQueryService {

    // Vị trí đếm trên mọi người đang chờ đầu sách đó, không phụ thuộc bộ lọc hay trang (ERD mục 4).
    private static final String SELECT =
            "SELECT rv.id, rv.status, rv.created_at, b.id AS book_id, b.title,"
                    + " r.id AS reader_id, r.card_number, r.full_name,"
                    + " CASE WHEN rv.status = 'READY' THEN rv.hold_until END AS hold_until,"
                    + " CASE WHEN rv.status = 'WAITING' THEN (SELECT count(*)::int FROM reservation q"
                    + " WHERE q.book_id = rv.book_id AND q.status = 'WAITING'"
                    + " AND (q.created_at, q.id) <= (rv.created_at, rv.id)) END AS queue_position"
                    + " FROM reservation rv JOIN book b ON b.id = rv.book_id"
                    + " JOIN reader r ON r.id = rv.reader_id";

    private final JdbcClient jdbc;

    ReservationQueryService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /**
     * Mới nhất trước.
     *
     * @param readerId null là mọi độc giả
     * @param status null là mọi trạng thái
     */
    PageResponse<ReservationResponse> search(
            Long readerId, ReservationStatus status, Pageable page) {
        Map<String, Object> params = new HashMap<>();
        StringBuilder where = new StringBuilder(" WHERE 1 = 1");
        if (readerId != null) {
            where.append(" AND rv.reader_id = :readerId");
            params.put("readerId", readerId);
        }
        if (status != null) {
            where.append(" AND rv.status = :status");
            params.put("status", status.name());
        }
        long total =
                jdbc.sql("SELECT count(*) FROM reservation rv" + where)
                        .params(params)
                        .query(Long.class)
                        .single();
        List<ReservationResponse> items =
                jdbc.sql(
                                SELECT
                                        + where
                                        + " ORDER BY rv.created_at DESC, rv.id DESC"
                                        + " LIMIT :limit OFFSET :offset")
                        .params(params)
                        .param("limit", page.getPageSize())
                        .param("offset", page.getOffset())
                        .query((rs, row) -> map(rs))
                        .list();
        return PageResponse.of(items, page.getPageNumber(), page.getPageSize(), total);
    }

    ReservationResponse get(long id) {
        return jdbc.sql(SELECT + " WHERE rv.id = ?").param(id).query((rs, row) -> map(rs)).single();
    }

    /** Đặt trước còn hiệu lực của một độc giả cho một đầu sách; nhiều nhất một. */
    Optional<ReservationResponse> findActive(long readerId, long bookId) {
        return jdbc.sql(
                        SELECT
                                + " WHERE rv.reader_id = ? AND rv.book_id = ?"
                                + " AND rv.status IN ('WAITING', 'READY')")
                .params(readerId, bookId)
                .query((rs, row) -> map(rs))
                .optional();
    }

    private static ReservationResponse map(ResultSet rs) throws SQLException {
        return new ReservationResponse(
                rs.getLong("id"),
                new ReservationResponse.ReservedBook(rs.getLong("book_id"), rs.getString("title")),
                new ReaderRef(
                        rs.getLong("reader_id"),
                        rs.getString("card_number"),
                        rs.getString("full_name")),
                rs.getObject("queue_position", Integer.class),
                ReservationStatus.valueOf(rs.getString("status")),
                rs.getObject("hold_until", LocalDate.class),
                rs.getObject("created_at", OffsetDateTime.class));
    }
}
