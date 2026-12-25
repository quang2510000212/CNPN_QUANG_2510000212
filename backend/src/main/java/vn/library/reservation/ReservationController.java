package vn.library.reservation;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.library.common.PageQuery;
import vn.library.common.PageResponse;

/** Đặt trước của mọi độc giả cho thủ thư (FR-27). */
@RestController
@RequestMapping("/api/reservations")
class ReservationController {

    private final ReservationQueryService queries;

    ReservationController(ReservationQueryService queries) {
        this.queries = queries;
    }

    /** Mới nhất trước; thứ tự cố định nên không nhận {@code sort}. */
    @GetMapping
    @PreAuthorize("hasAuthority('LOAN_CREATE')")
    PageResponse<ReservationResponse> list(
            @RequestParam(required = false) ReservationStatus status,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size) {
        return queries.search(null, status, PageQuery.unsorted(page, size));
    }
}
