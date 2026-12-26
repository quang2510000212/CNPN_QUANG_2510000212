package vn.library.reader;

import java.time.Clock;
import java.time.LocalDate;
import java.util.Collection;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Đếm sách đang mượn và khoản phạt của nhiều độc giả bằng một câu lệnh (FR-20, FR-25). */
@Repository
public class ReaderCountQuery {

    private static final String OPEN_ITEMS =
            "(SELECT count(*) FROM loan l JOIN loan_item li ON li.loan_id = l.id"
                    + " WHERE l.reader_id = r.id AND li.returned_at IS NULL";

    private static final String SELECT =
            "SELECT r.id, "
                    + OPEN_ITEMS
                    + ") AS open_count, "
                    + OPEN_ITEMS
                    + " AND li.due_date < :today) AS overdue_count,"
                    + " (SELECT count(*) FROM fine f JOIN loan_item li ON li.id = f.loan_item_id"
                    + " JOIN loan l ON l.id = li.loan_id"
                    + " WHERE l.reader_id = r.id AND f.status = 'UNPAID') AS unpaid_count"
                    + " FROM reader r WHERE r.id = ANY(CAST(:ids AS bigint[]))";

    private final JdbcClient jdbc;
    private final Clock clock;

    ReaderCountQuery(JdbcClient jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    /** Có một phần tử cho mỗi mã độc giả đang tồn tại. */
    public Map<Long, ReaderCounts> findByReaderIds(Collection<Long> readerIds) {
        return jdbc
                .sql(SELECT)
                .param("today", LocalDate.now(clock))
                .param("ids", readerIds.toArray(Long[]::new))
                .query(
                        (rs, row) ->
                                Map.entry(
                                        rs.getLong("id"),
                                        new ReaderCounts(
                                                rs.getInt("open_count"),
                                                rs.getInt("overdue_count"),
                                                rs.getInt("unpaid_count"))))
                .list()
                .stream()
                .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
    }
}
