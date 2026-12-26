package vn.library.audit;

import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.library.common.PageQuery;
import vn.library.common.PageResponse;

@RestController
@RequestMapping("/api/audit-logs")
class AuditLogController {

    private final AuditLogQueryService queries;

    AuditLogController(AuditLogQueryService queries) {
        this.queries = queries;
    }

    /** Mới nhất trước; thứ tự cố định nên không nhận {@code sort}. */
    @GetMapping
    @PreAuthorize("hasAuthority('AUDIT_VIEW')")
    PageResponse<AuditLogResponse> list(
            @RequestParam(required = false) String username,
            @RequestParam(required = false) AuditAction action,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
                    LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
                    LocalDate to,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size) {
        return queries.search(username, action, from, to, PageQuery.unsorted(page, size));
    }
}
