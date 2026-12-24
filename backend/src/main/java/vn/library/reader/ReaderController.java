package vn.library.reader;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.library.common.PageQuery;
import vn.library.common.PageResponse;

@RestController
@RequestMapping("/api/readers")
class ReaderController {

    private static final String DEFAULT_SORT = "cardNumber,asc";

    private final ReaderService readerService;

    ReaderController(ReaderService readerService) {
        this.readerService = readerService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('READER_VIEW')")
    PageResponse<ReaderDetailResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) ReaderType type,
            @RequestParam(required = false) CardStatus status,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @RequestParam(required = false) String sort) {
        return readerService.search(
                q,
                type,
                status,
                PageQuery.of(page, size, sort, ReaderService.SORTABLE_FIELDS, DEFAULT_SORT));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('READER_VIEW')")
    ReaderDetailResponse get(@PathVariable long id) {
        return readerService.get(id);
    }
}
