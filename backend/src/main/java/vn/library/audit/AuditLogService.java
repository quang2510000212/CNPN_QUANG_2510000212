package vn.library.audit;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Ghi nhật ký của yêu cầu đang chạy, trong cùng giao dịch với nghiệp vụ (FR-10). */
@Service
public class AuditLogService {

    private final JdbcClient jdbc;
    private final HttpServletRequest request;

    // request là proxy trỏ tới yêu cầu hiện tại.
    AuditLogService(JdbcClient jdbc, HttpServletRequest request) {
        this.jdbc = jdbc;
        this.request = request;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void record(AuditAction action, String entityType, String entityId, String detail) {
        jdbc.sql(
                        "INSERT INTO audit_log"
                                + " (username, action, entity_type, entity_id, detail, ip_address)"
                                + " VALUES (?, ?, ?, ?, ?, ?)")
                .params(
                        currentUsername(),
                        action.name(),
                        entityType,
                        entityId,
                        detail,
                        ClientIp.of(request))
                .update();
    }

    private static String currentUsername() {
        JwtAuthenticationToken authentication =
                (JwtAuthenticationToken) SecurityContextHolder.getContext().getAuthentication();
        String username = authentication.getToken().getClaimAsString("preferred_username");
        return username != null ? username : authentication.getName();
    }
}
