package vn.library.notification;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import vn.library.common.PageResponse;

/** Đọc và đánh dấu bảng {@code notification}; tạo mới đi qua {@link NotificationSender}. */
@Repository
class NotificationRepository {

    private final JdbcClient jdbc;

    NotificationRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Mới nhất trước; cùng thời điểm thì id lớn hơn trước để dòng không nhảy giữa các trang. */
    PageResponse<NotificationResponse> findByReader(long readerId, Pageable page) {
        long total =
                jdbc.sql("SELECT count(*) FROM notification WHERE reader_id = ?")
                        .param(readerId)
                        .query(Long.class)
                        .single();
        List<NotificationResponse> items =
                jdbc.sql(
                                "SELECT id, type, title, content, created_at, read_at"
                                        + " FROM notification WHERE reader_id = ?"
                                        + " ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?")
                        .params(readerId, page.getPageSize(), page.getOffset())
                        .query(
                                (rs, row) ->
                                        new NotificationResponse(
                                                rs.getLong("id"),
                                                NotificationType.valueOf(rs.getString("type")),
                                                rs.getString("title"),
                                                rs.getString("content"),
                                                rs.getObject("created_at", OffsetDateTime.class)
                                                        .toInstant(),
                                                rs.getObject("read_at") != null))
                        .list();
        return PageResponse.of(items, page.getPageNumber(), page.getPageSize(), total);
    }

    long countUnread(long readerId) {
        return jdbc.sql(
                        "SELECT count(*) FROM notification"
                                + " WHERE reader_id = ? AND read_at IS NULL")
                .param(readerId)
                .query(Long.class)
                .single();
    }

    boolean belongsTo(long id, long readerId) {
        return jdbc.sql(
                        "SELECT EXISTS (SELECT 1 FROM notification"
                                + " WHERE id = ? AND reader_id = ?)")
                .params(id, readerId)
                .query(Boolean.class)
                .single();
    }

    /** Đã đọc rồi thì giữ nguyên thời điểm đọc đầu tiên. */
    void markRead(long id, long readerId, Instant readAt) {
        jdbc.sql(
                        "UPDATE notification SET read_at = :readAt, updated_at = :readAt"
                                + " WHERE id = :id AND reader_id = :readerId AND read_at IS NULL")
                .param("readAt", readAt.atOffset(ZoneOffset.UTC))
                .param("id", id)
                .param("readerId", readerId)
                .update();
    }

    void markAllRead(long readerId, Instant readAt) {
        jdbc.sql(
                        "UPDATE notification SET read_at = :readAt, updated_at = :readAt"
                                + " WHERE reader_id = :readerId AND read_at IS NULL")
                .param("readAt", readAt.atOffset(ZoneOffset.UTC))
                .param("readerId", readerId)
                .update();
    }
}
