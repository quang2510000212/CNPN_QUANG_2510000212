package vn.library.reader;

import java.time.Clock;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.library.excel.ExcelWriter;

@RestController
@RequestMapping("/api/readers")
class ReaderExportController {

    private static final List<String> HEADERS =
            List.of(
                    "Mã thẻ",
                    "Họ tên",
                    "Email",
                    "Số điện thoại",
                    "Loại",
                    "Hạn thẻ",
                    "Trạng thái",
                    "Đang mượn",
                    "Khoản phạt chưa đóng");

    private final ReaderService readerService;
    private final Clock clock;

    ReaderExportController(ReaderService readerService, Clock clock) {
        this.readerService = readerService;
        this.clock = clock;
    }

    /** FR-22: nhận đúng tham số lọc của danh sách, bỏ qua phân trang. */
    @GetMapping("/export")
    @PreAuthorize("hasAuthority('READER_VIEW')")
    ResponseEntity<byte[]> export(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) ReaderType type,
            @RequestParam(required = false) CardStatus status) {
        LocalDate today = LocalDate.now(clock);
        List<? extends List<?>> rows =
                readerService.findAllMatching(q, type, status).stream()
                        .map(
                                reader ->
                                        (List<?>)
                                                Arrays.asList(
                                                        reader.cardNumber(),
                                                        reader.fullName(),
                                                        reader.email(),
                                                        reader.phone(),
                                                        typeLabel(reader.type()),
                                                        reader.cardExpiryDate(),
                                                        statusLabel(reader, today),
                                                        reader.openLoanCount(),
                                                        reader.unpaidFineCount()))
                        .toList();
        return ExcelWriter.download(
                ExcelWriter.write(new ExcelWriter.SheetData("Độc giả", HEADERS, rows)),
                "doc-gia.xlsx");
    }

    // Nhãn giống màn hình Độc giả (SCR-09): thẻ khóa được ưu tiên hơn thẻ hết hạn.
    private static String typeLabel(ReaderType type) {
        return switch (type) {
            case STUDENT -> "Sinh viên";
            case LECTURER -> "Giảng viên";
        };
    }

    private static String statusLabel(ReaderDetailResponse reader, LocalDate today) {
        if (reader.status() == CardStatus.LOCKED) {
            return "Đã khóa";
        }
        return reader.cardExpiryDate().isBefore(today) ? "Hết hạn" : "Đang hoạt động";
    }
}
