package vn.library.notification;

import java.time.Instant;

/** Một thông báo trên màn hình của độc giả (hợp đồng API mục 2). */
public record NotificationResponse(
        long id,
        NotificationType type,
        String title,
        String content,
        Instant createdAt,
        boolean read) {}
