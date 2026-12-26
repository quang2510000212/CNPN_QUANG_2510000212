package vn.library.catalog;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;
import vn.library.reservation.ReservationQueue;

/**
 * Điểm duy nhất báo "bản sao vừa về AVAILABLE": thêm bản sao mới, sửa trạng thái về sẵn sàng, trả
 * sách, đặt trước bị hủy hoặc hết hạn. Đầu sách còn người chờ thì bản sao sang RESERVED cho người
 * đầu hàng (FR-31), nên không bao giờ vừa có người chờ vừa có bản sẵn sàng.
 *
 * <p>Gọi trong giao dịch đã khóa đầu sách, sau khi trạng thái đã ghi.
 */
@Component
class CopyAvailability {

    private final CopyRepository copies;
    private final ReservationQueue queue;

    CopyAvailability(CopyRepository copies, ReservationQueue queue) {
        this.copies = copies;
        this.queue = queue;
    }

    /** Ghi bản sao mới (luôn AVAILABLE) rồi báo vừa sẵn sàng; trả mã mới theo từng đầu sách. */
    Map<Long, List<Long>> insertAvailable(List<CopyRepository.CopyInsert> inserts) {
        Map<Long, List<Long>> idsByBook = copies.insertAll(inserts);
        // Lọc một lần: import hàng nghìn đầu sách mới không hỏi hàng đợi từng cuốn.
        queue.booksWithWaiting(idsByBook.keySet())
                .forEach(bookId -> becameAvailable(bookId, idsByBook.get(bookId)));
        return idsByBook;
    }

    void becameAvailable(long bookId, Collection<Long> copyIds) {
        List<Long> held = queue.assign(bookId, copyIds);
        if (!held.isEmpty()) {
            copies.markReserved(held);
        }
    }
}
