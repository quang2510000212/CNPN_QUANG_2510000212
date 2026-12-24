package vn.library.fine;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.library.common.PageQuery;
import vn.library.common.PageResponse;

@RestController
@RequestMapping("/api/fines")
class FineController {

    private final FineService fineService;

    FineController(FineService fineService) {
        this.fineService = fineService;
    }

    /** Mới nhất trước; thứ tự cố định nên không nhận {@code sort}. */
    @GetMapping
    @PreAuthorize("hasAuthority('FINE_MANAGE')")
    PageResponse<FineResponse> list(
            @RequestParam(required = false) FineStatus status,
            @RequestParam(required = false) String readerQuery,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size) {
        return fineService.search(
                new FineFilter(null, status, readerQuery), PageQuery.unsorted(page, size));
    }
}
