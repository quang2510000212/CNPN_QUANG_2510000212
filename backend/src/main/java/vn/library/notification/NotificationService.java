package vn.library.notification;

import java.time.Clock;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.library.common.BusinessException;
import vn.library.common.PageResponse;
import vn.library.loan.BorrowerQuery;

/**
 * Thông báo của người đang đăng nhập (FR-40). Độc giả luôn lấy từ tài khoản, không nhận từ yêu cầu;
 * tài khoản không có hồ sơ thì không có thông báo nào (NFR-05).
 */
@Service
class NotificationService {

    private final BorrowerQuery borrowers;
    private final NotificationRepository notifications;
    private final Clock clock;

    NotificationService(
            BorrowerQuery borrowers, NotificationRepository notifications, Clock clock) {
        this.borrowers = borrowers;
        this.notifications = notifications;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    PageResponse<NotificationResponse> list(UUID account, Pageable page) {
        return borrowers
                .findIdByAccount(account)
                .map(readerId -> notifications.findByReader(readerId, page))
                .orElseGet(
                        () ->
                                PageResponse.of(
                                        List.of(), page.getPageNumber(), page.getPageSize(), 0));
    }

    @Transactional(readOnly = true)
    UnreadCountResponse unreadCount(UUID account) {
        return new UnreadCountResponse(
                borrowers.findIdByAccount(account).map(notifications::countUnread).orElse(0L));
    }

    @Transactional
    void markRead(UUID account, long id) {
        // Của người khác và không tồn tại trả lời giống hệt nhau.
        Optional<Long> owner =
                borrowers
                        .findIdByAccount(account)
                        .filter(readerId -> notifications.belongsTo(id, readerId));
        long readerId =
                owner.orElseThrow(
                        () ->
                                new BusinessException(
                                        HttpStatus.NOT_FOUND,
                                        "NOT_FOUND",
                                        "Không tìm thấy thông báo"));
        notifications.markRead(id, readerId, clock.instant());
    }

    @Transactional
    void markAllRead(UUID account) {
        borrowers
                .findIdByAccount(account)
                .ifPresent(readerId -> notifications.markAllRead(readerId, clock.instant()));
    }
}
