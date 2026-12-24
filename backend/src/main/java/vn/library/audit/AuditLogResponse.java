package vn.library.audit;

import java.time.OffsetDateTime;

public record AuditLogResponse(
        long id,
        OffsetDateTime occurredAt,
        String username,
        AuditAction action,
        String entityType,
        String entityId,
        String detail,
        String ipAddress) {}
