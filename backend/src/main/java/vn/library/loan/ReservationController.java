package vn.library.loan;

import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.library.common.PageQuery;
import vn.library.common.PageResponse;

@RestController
@RequestMapping("/api/reservations")
class ReservationController {

    /**
     * Đặt trước làm ở Sprint 4, chưa có bảng nên trang luôn rỗng. Vẫn kiểm tra {@code status} và
     * phân trang để giao diện gọi đúng ngay từ bây giờ.
     */
    @GetMapping
    @PreAuthorize("hasAuthority('LOAN_CREATE')")
    PageResponse<Void> list(
            @RequestParam(required = false) ReservationStatus status,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size) {
        var pageable = PageQuery.unsorted(page, size);
        return PageResponse.of(List.of(), pageable.getPageNumber(), pageable.getPageSize(), 0);
    }
}
