package vn.library.catalog;

import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import vn.library.excel.ExcelWriter;

@RestController
@RequestMapping("/api/books")
class BookImportController {

    private final BookImportService importService;

    BookImportController(BookImportService importService) {
        this.importService = importService;
    }

    @GetMapping("/import-template")
    @PreAuthorize("hasAuthority('BOOK_IMPORT')")
    ResponseEntity<byte[]> template() {
        return download(BookImportTemplate.create(), "mau-import-sach.xlsx");
    }

    @PostMapping("/import")
    @PreAuthorize("hasAuthority('BOOK_IMPORT')")
    ImportResult importBooks(
            @RequestParam("file") MultipartFile file,
            @RequestParam(defaultValue = "false") boolean skipInvalidRows) {
        return importService.importBooks(file, skipInvalidRows);
    }

    static ResponseEntity<byte[]> download(byte[] workbook, String filename) {
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(ExcelWriter.CONTENT_TYPE))
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(filename).build().toString())
                .body(workbook);
    }
}
