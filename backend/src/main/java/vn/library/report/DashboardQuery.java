package vn.library.report;

import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Số liệu tổng hợp cho Dashboard (FR-37). "Lượt mượn" là một cuốn trong phiếu mượn. */
@Repository
class DashboardQuery {

    private static final int MONTHS = 12;
    private static final int TOP_BOOKS = 10;

    // Độc giả hoạt động: thẻ không khóa và còn hạn.
    private static final String SUMMARY =
            "SELECT (SELECT count(*) FROM book) AS total_books,"
                    + " (SELECT count(*) FROM book_copy) AS total_copies,"
                    + " (SELECT count(*) FROM book_copy WHERE status = 'BORROWED')"
                    + " AS borrowed_copies,"
                    + " (SELECT count(*) FROM loan_item WHERE returned_at IS NULL"
                    + " AND due_date < :today) AS overdue_items,"
                    + " (SELECT count(*) FROM reader WHERE status = 'ACTIVE'"
                    + " AND card_expiry_date >= :today) AS active_readers,"
                    + " (SELECT coalesce(sum(amount), 0) FROM fine WHERE status = 'UNPAID')"
                    + " AS unpaid_fine_amount";

    private static final String LOANS_BY_MONTH =
            "SELECT CAST(date_trunc('month', l.borrowed_date) AS date) AS month, count(*) AS total"
                    + " FROM loan l JOIN loan_item li ON li.loan_id = l.id"
                    + " WHERE l.borrowed_date >= :from GROUP BY 1";

    private static final String LOANED_BOOKS =
            " FROM loan_item li JOIN book_copy bc ON bc.id = li.copy_id"
                    + " JOIN book b ON b.id = bc.book_id";

    private static final String TOP =
            "SELECT b.id, b.title, count(*) AS total"
                    + LOANED_BOOKS
                    + " GROUP BY b.id ORDER BY total DESC, b.id LIMIT :limit";

    private static final String CATEGORY_SHARE =
            "SELECT c.id, c.name, count(*) AS total"
                    + LOANED_BOOKS
                    + " JOIN category c ON c.id = b.category_id"
                    + " GROUP BY c.id ORDER BY total DESC, c.id";

    private final JdbcClient jdbc;
    private final Clock clock;

    DashboardQuery(JdbcClient jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    DashboardSummary summary() {
        return jdbc.sql(SUMMARY)
                .param("today", LocalDate.now(clock))
                .query(
                        (rs, row) ->
                                new DashboardSummary(
                                        rs.getLong("total_books"),
                                        rs.getLong("total_copies"),
                                        rs.getLong("borrowed_copies"),
                                        rs.getLong("overdue_items"),
                                        rs.getLong("active_readers"),
                                        rs.getLong("unpaid_fine_amount")))
                .single();
    }

    /** 12 tháng gần nhất, tháng cũ trước; tháng không có lượt mượn vẫn có với số 0. */
    List<MonthlyLoans> loansByMonth() {
        YearMonth first = YearMonth.now(clock).minusMonths(MONTHS - 1);
        Map<YearMonth, Long> counts =
                jdbc
                        .sql(LOANS_BY_MONTH)
                        .param("from", first.atDay(1))
                        .query(
                                (rs, row) ->
                                        Map.entry(
                                                YearMonth.from(
                                                        rs.getObject("month", LocalDate.class)),
                                                rs.getLong("total")))
                        .list()
                        .stream()
                        .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
        return IntStream.range(0, MONTHS)
                .mapToObj(first::plusMonths)
                .map(month -> new MonthlyLoans(month.toString(), counts.getOrDefault(month, 0L)))
                .toList();
    }

    List<TopBook> topBooks() {
        return jdbc.sql(TOP)
                .param("limit", TOP_BOOKS)
                .query(
                        (rs, row) ->
                                new TopBook(
                                        rs.getLong("id"),
                                        rs.getString("title"),
                                        rs.getLong("total")))
                .list();
    }

    List<CategoryShare> categoryShare() {
        return jdbc.sql(CATEGORY_SHARE)
                .query(
                        (rs, row) ->
                                new CategoryShare(
                                        rs.getLong("id"),
                                        rs.getString("name"),
                                        rs.getLong("total")))
                .list();
    }
}
