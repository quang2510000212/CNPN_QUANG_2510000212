package vn.library.loan;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Bảng {@code loan_rules}, luôn có đúng một dòng. */
@Repository
public class LoanRulesRepository {

    private final JdbcClient jdbc;

    LoanRulesRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    private static final String SELECT =
            "SELECT loan_days, max_books_student, max_books_lecturer, fine_per_day,"
                    + " damage_fine_rate, lost_fine_rate, hold_days, max_renewals"
                    + " FROM loan_rules WHERE id = 1";

    public LoanRules current() {
        return select(SELECT);
    }

    /** Đọc và khóa dòng quy định tới hết giao dịch, để hai lần lưu nối tiếp nhau (NFR-10). */
    LoanRules currentForUpdate() {
        return select(SELECT + " FOR UPDATE");
    }

    void update(LoanRules rules) {
        jdbc.sql(
                        "UPDATE loan_rules SET loan_days = ?, max_books_student = ?,"
                                + " max_books_lecturer = ?, fine_per_day = ?, damage_fine_rate = ?,"
                                + " lost_fine_rate = ?, hold_days = ?, max_renewals = ?,"
                                + " updated_at = now() WHERE id = 1")
                .params(
                        rules.loanDays(),
                        rules.maxBooksStudent(),
                        rules.maxBooksLecturer(),
                        rules.finePerDay(),
                        rules.damageFineRate(),
                        rules.lostFineRate(),
                        rules.holdDays(),
                        rules.maxRenewals())
                .update();
    }

    private LoanRules select(String sql) {
        return jdbc.sql(sql)
                .query(
                        (rs, row) ->
                                new LoanRules(
                                        rs.getInt("loan_days"),
                                        rs.getInt("max_books_student"),
                                        rs.getInt("max_books_lecturer"),
                                        rs.getLong("fine_per_day"),
                                        rs.getBigDecimal("damage_fine_rate"),
                                        rs.getBigDecimal("lost_fine_rate"),
                                        rs.getInt("hold_days"),
                                        rs.getInt("max_renewals")))
                .single();
    }
}
