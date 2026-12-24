package vn.library.catalog;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Điểm duy nhất báo "bản sao vừa về AVAILABLE": thêm bản sao mới, sửa trạng thái về sẵn sàng (và
 * sau này là trả sách). Hàng đợi đặt trước (FR-31, Sprint 4) sẽ gắn vào đây để chuyển bản sao cho
 * người chờ đầu tiên; chưa có hàng đợi nên hiện chưa làm gì.
 *
 * <p>Gọi trong giao dịch đã khóa đầu sách, sau khi trạng thái đã ghi.
 */
@Component
class CopyAvailability {

    private final CopyRepository copies;

    CopyAvailability(CopyRepository copies) {
        this.copies = copies;
    }

    /** Ghi bản sao mới (luôn AVAILABLE) rồi báo vừa sẵn sàng; trả mã mới theo từng đầu sách. */
    Map<Long, List<Long>> insertAvailable(List<CopyRepository.CopyInsert> inserts) {
        Map<Long, List<Long>> idsByBook = copies.insertAll(inserts);
        idsByBook.forEach(this::becameAvailable);
        return idsByBook;
    }

    void becameAvailable(long bookId, Collection<Long> copyIds) {
        // FR-31: nếu đầu sách còn đặt trước WAITING thì bản sao sang RESERVED cho người đầu hàng.
    }
}
