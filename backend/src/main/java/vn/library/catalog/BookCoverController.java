package vn.library.catalog;

import java.util.concurrent.TimeUnit;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/books/{id}/cover")
class BookCoverController {

    private final BookCoverService covers;

    BookCoverController(BookCoverService covers) {
        this.covers = covers;
    }

    /**
     * Thẻ {@code <img>} gửi Accept chỉ có ảnh, nên trường hợp chưa có ảnh trả 404 rỗng thay vì JSON
     * lỗi (JSON sẽ không thỏa Accept và thành 406).
     */
    @GetMapping
    ResponseEntity<byte[]> get(@PathVariable long id) {
        return covers.find(id)
                .map(
                        cover ->
                                ResponseEntity.ok()
                                        .contentType(MediaType.parseMediaType(cover.contentType()))
                                        // Địa chỉ ảnh có ?v=<phiên bản> nên được giữ lâu.
                                        .cacheControl(
                                                CacheControl.maxAge(7, TimeUnit.DAYS).cachePublic())
                                        .header("X-Content-Type-Options", "nosniff")
                                        .body(cover.data()))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PutMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('BOOK_MANAGE')")
    void put(@PathVariable long id, @RequestParam("file") MultipartFile file) {
        covers.save(id, file);
    }
}
