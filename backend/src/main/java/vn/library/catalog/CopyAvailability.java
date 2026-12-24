package vn.library.catalog;

import java.util.Collection;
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

    void becameAvailable(long bookId, Collection<Long> copyIds) {
        // FR-31: nếu đầu sách còn đặt trước WAITING thì bản sao sang RESERVED cho người đầu hàng.
    }
}
