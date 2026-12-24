package vn.library.fine;

import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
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

    // Không nhận nội dung: luôn thu đủ khoản (hợp đồng API mục 8).
    @PostMapping("/{id}/pay")
    @PreAuthorize("hasAuthority('FINE_MANAGE')")
    FineResponse pay(@PathVariable long id, @AuthenticationPrincipal Jwt token) {
        String username = token.getClaimAsString("preferred_username");
        return fineService.pay(id, username != null ? username : token.getSubject());
    }

    @GetMapping("/{id}/receipt")
    @PreAuthorize("hasAuthority('FINE_MANAGE')")
    ResponseEntity<byte[]> receipt(@PathVariable long id) {
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment()
                                .filename("bien-nhan-" + id + ".pdf")
                                .build()
                                .toString())
                .body(fineService.receipt(id));
    }
}
