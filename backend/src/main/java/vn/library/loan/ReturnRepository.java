package vn.library.loan;

import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import vn.library.reader.ReaderRef;

/** Truy vấn phục vụ nhận trả sách. */
@Repository
class ReturnRepository {

    record OpenLoanItem(long loanItemId, long loanId, ReaderRef reader) {}

    private final JdbcClient jdbc;

    ReturnRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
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
