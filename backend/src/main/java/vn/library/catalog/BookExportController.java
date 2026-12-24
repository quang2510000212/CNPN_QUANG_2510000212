package vn.library.catalog;

import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.library.excel.ExcelWriter;

@RestController
@RequestMapping("/api/books")
class BookExportController {

    /** FR-19: tối đa 5.000 dòng. */
    static final int MAX_ROWS = 5_000;

    private static final List<String> HEADERS =
            List.of(
                    "ISBN",
                    "Tên sách",
                    "Tác giả",
                    "Thể loại",
                    "Nhà xuất bản",
                    "Năm",
                    "Giá",
                    "Mô tả",
                    "Số bản sao",
                    "Số bản sẵn sàng");

    private final BookQueryService queries;

    BookExportController(BookQueryService queries) {
        this.queries = queries;
    }

    /** Nhận đúng tham số lọc của danh sách, bỏ qua phân trang. */
    @GetMapping("/export")
    @PreAuthorize("hasAuthority('BOOK_IMPORT')")
    ResponseEntity<byte[]> export(BookFilter filter) {
        List<? extends List<?>> rows =
                queries.exportDetails(filter, MAX_ROWS).stream()
                        .map(
                                book ->
                                        (List<?>)
                                                Arrays.asList(
                                                        book.isbn(),
                                                        book.title(),
                                                        book.authors().stream()
                                                                .map(Named::name)
                                                                .collect(Collectors.joining("; ")),
                                                        book.category().name(),
                                                        book.publisher().name(),
                                                        book.publishYear(),
                                                        book.price(),
                                                        book.description(),
                                                        book.totalCopies(),
                                                        book.availableCopies()))
                        .toList();
        return BookImportController.download(
                ExcelWriter.write(new ExcelWriter.SheetData("Sách", HEADERS, rows)), "sach.xlsx");
    }
}
