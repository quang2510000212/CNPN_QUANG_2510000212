package vn.library.audit;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import vn.library.common.BusinessException;
import vn.library.common.ErrorResponse;
import vn.library.common.LikePattern;
import vn.library.common.PageResponse;
import vn.library.common.TimeConfig;

/** Xem nhật ký (FR-10). Chỉ đọc: ứng dụng không có lệnh sửa hay xóa nhật ký. */
@Service
class AuditLogQueryService {

    private final JdbcClient jdbc;

    AuditLogQueryService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /**
     * @param from ngày đầu, tính cả ngày đó theo giờ Việt Nam; null là không giới hạn
     * @param to ngày cuối, tính cả ngày đó theo giờ Việt Nam; null là không giới hạn
     */
    PageResponse<AuditLogResponse> search(
            String username, AuditAction action, LocalDate from, LocalDate to, Pageable page) {
        if (from != null && to != null && from.isAfter(to)) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "VALIDATION_ERROR",
                    "Dữ liệu không hợp lệ",
                    List.of(
                            new ErrorResponse.FieldDetail(
                                    "from", "Invalid", "Từ ngày không được sau đến ngày")));
        }
        StringBuilder where = new StringBuilder(" WHERE 1 = 1");
        Map<String, Object> params = new HashMap<>();
        if (username != null && !username.isBlank()) {
            where.append(" AND lower(username) LIKE lower(:username) ESCAPE '\\'");
            params.put("username", LikePattern.contains(username));
        }
        if (action != null) {
            where.append(" AND action = :action");
            params.put("action", action.name());
        }
        if (from != null) {
            where.append(" AND occurred_at >= :from");
            params.put("from", startOfDay(from));
        }
        if (to != null) {
            // Hết ngày cuối là đầu ngày kế tiếp, không gồm đúng thời điểm đó.
            where.append(" AND occurred_at < :toExclusive");
            params.put("toExclusive", startOfDay(to.plusDays(1)));
        }
        long total =
                jdbc.sql("SELECT count(*) FROM audit_log" + where)
                        .params(params)
                        .query(Long.class)
                        .single();
        // Cùng thời điểm thì id lớn hơn trước, để dòng bằng nhau không nhảy giữa các trang.
        List<AuditLogResponse> items =
                jdbc.sql(
                                "SELECT id, occurred_at, username, action, entity_type, entity_id,"
                                        + " detail, ip_address FROM audit_log"
                                        + where
                                        + " ORDER BY occurred_at DESC, id DESC"
                                        + " LIMIT :limit OFFSET :offset")
                        .params(params)
                        .param("limit", page.getPageSize())
                        .param("offset", page.getOffset())
                        .query(
                                (row, index) ->
                                        new AuditLogResponse(
                                                row.getLong("id"),
                                                row.getObject("occurred_at", OffsetDateTime.class),
                                                row.getString("username"),
                                                AuditAction.valueOf(row.getString("action")),
                                                row.getString("entity_type"),
                                                row.getString("entity_id"),
                                                row.getString("detail"),
                                                row.getString("ip_address")))
                        .list();
        return PageResponse.of(items, page.getPageNumber(), page.getPageSize(), total);
    }

    private static OffsetDateTime startOfDay(LocalDate date) {
        return date.atStartOfDay(TimeConfig.VIETNAM_ZONE).toOffsetDateTime();
    }
}
