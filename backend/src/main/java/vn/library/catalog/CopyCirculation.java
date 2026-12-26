package vn.library.catalog;

import java.util.Collection;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Cửa vào duy nhất để mượn, trả đổi trạng thái bản sao. Nơi gọi phải khóa độc giả trước (nếu có),
 * vì thứ tự khóa là độc giả → đầu sách → bản sao → lượt mượn (NFR-10).
 */
@Component
@Transactional(propagation = Propagation.MANDATORY)
public class CopyCirculation {

    private final JdbcClient jdbc;
    private final CopyAvailability availability;

    CopyCirculation(JdbcClient jdbc, CopyAvailability availability) {
        this.jdbc = jdbc;
        this.availability = availability;
    }

    /** Khóa đầu sách khi chỉ đổi đặt trước hoặc lượt mượn; false nếu không có. */
    public boolean lockBook(long bookId) {
        return jdbc.sql("SELECT id FROM book WHERE id = ? FOR UPDATE")
                .param(bookId)
                .query(Long.class)
                .optional()
                .isPresent();
    }

    /**
     * Thôi giữ các bản sao (đặt trước bị hủy, hết hạn, hoặc người giữ mượn bản khác): sang người
     * chờ kế tiếp, không còn ai thì {@code AVAILABLE}. Nơi gọi đã khóa đầu sách.
     */
    public void release(long bookId, Collection<Long> copyIds) {
        List<Long> freed =
                jdbc.sql(
                                "UPDATE book_copy SET status = 'AVAILABLE', updated_at = now()"
                                        + " WHERE id = ANY(CAST(:ids AS bigint[]))"
                                        + " AND status = 'RESERVED' RETURNING id")
                        .param("ids", copyIds.toArray(Long[]::new))
                        .query(Long.class)
                        .list();
        if (!freed.isEmpty()) {
            availability.becameAvailable(bookId, freed);
        }
    }

    /** Khóa các bản sao theo mã vạch; mã vạch không có thì không nằm trong kết quả. */
    public List<CirculationCopy> lockByBarcodes(Collection<String> barcodes) {
        return lock(
                jdbc.sql("SELECT id FROM book_copy WHERE barcode = ANY(CAST(:barcodes AS text[]))")
                        .param("barcodes", barcodes.toArray(String[]::new))
                        .query(Long.class)
                        .list());
    }

    /** Khóa đầu sách rồi bản sao, mỗi loại theo id tăng dần; trả trạng thái đọc sau khi khóa. */
    public List<CirculationCopy> lock(Collection<Long> copyIds) {
        Long[] ids = copyIds.toArray(Long[]::new);
        jdbc.sql(
                        "SELECT id FROM book WHERE id IN (SELECT book_id FROM book_copy"
                                + " WHERE id = ANY(CAST(:ids AS bigint[]))) ORDER BY id FOR UPDATE")
                .param("ids", ids)
                .query(Long.class)
                .list();
        return jdbc.sql(
                        "SELECT c.id, c.book_id, b.title, b.price, c.barcode, c.status"
                                + " FROM book_copy c JOIN book b ON b.id = c.book_id"
                                + " WHERE c.id = ANY(CAST(:ids AS bigint[]))"
                                + " ORDER BY c.id FOR UPDATE OF c")
                .param("ids", ids)
                .query(
                        (rs, row) ->
                                new CirculationCopy(
                                        rs.getLong("id"),
                                        rs.getLong("book_id"),
                                        rs.getString("title"),
                                        rs.getLong("price"),
                                        rs.getString("barcode"),
                                        CopyStatus.valueOf(rs.getString("status"))))
                .list();
    }

    public void markBorrowed(Collection<Long> copyIds) {
        setStatus(copyIds, CopyStatus.BORROWED);
    }

    /**
     * Trả tốt thì {@code AVAILABLE} và đi qua hàng đợi đặt trước; hỏng, mất thì giữ trạng thái đó.
     */
    public void markReturned(CirculationCopy copy, CopyStatus status) {
        if (status.isHeldByLoanOrReservation()) {
            throw new IllegalArgumentException("Không phải trạng thái sau khi trả: " + status);
        }
        List<Long> copyIds = List.of(copy.id());
        setStatus(copyIds, status);
        if (status == CopyStatus.AVAILABLE) {
            availability.becameAvailable(copy.bookId(), copyIds);
        }
    }

    private void setStatus(Collection<Long> copyIds, CopyStatus status) {
        jdbc.sql(
                        "UPDATE book_copy SET status = :status, updated_at = now()"
                                + " WHERE id = ANY(CAST(:ids AS bigint[]))")
                .param("status", status.name())
                .param("ids", copyIds.toArray(Long[]::new))
                .update();
    }
}
