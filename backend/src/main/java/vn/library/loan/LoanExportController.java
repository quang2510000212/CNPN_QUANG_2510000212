package vn.library.loan;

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
@RequestMapping("/api/loans")
class LoanExportController {

    private static final List<String> HEADERS =
            List.of(
                    "Mã phiếu",
                    "Mã thẻ",
                    "Độc giả",
                    "Số sách",
                    "Ngày lập",
                    "Người lập",
                    "Trạng thái",
                    "Quá hạn");

    private final LoanQueryService loanQueries;

    LoanExportController(LoanQueryService loanQueries) {
        this.loanQueries = loanQueries;
    }

    /** FR-39: nhận đúng tham số lọc của danh sách, bỏ qua phân trang. */
    @GetMapping("/export")
    @PreAuthorize("hasAuthority('LOAN_CREATE')")
    ResponseEntity<byte[]> export(
            @RequestParam(required = false) String readerQuery,
            @RequestParam(required = false) LoanStatus status,
            @RequestParam(required = false) Boolean overdue) {
        List<? extends List<?>> rows =
                loanQueries.findAllMatching(readerQuery, status, overdue).stream()
                        .map(
                                loan ->
                                        (List<?>)
                                                Arrays.asList(
                                                        loan.id(),
                                                        loan.reader().cardNumber(),
                                                        loan.reader().fullName(),
                                                        loan.itemCount(),
                                                        loan.borrowedDate(),
                                                        loan.createdBy(),
                                                        statusLabel(loan.status()),
                                                        loan.overdue() ? "Có" : "Không"))
                        .toList();
        return ExcelWriter.download(
                ExcelWriter.write(new ExcelWriter.SheetData("Phiếu mượn", HEADERS, rows)),
                "phieu-muon.xlsx");
    }

    // Nhãn giống màn hình Phiếu mượn (SCR-12).
    private static String statusLabel(LoanStatus status) {
        return switch (status) {
            case OPEN -> "Đang mượn";
            case RETURNED -> "Đã trả";
        };
    }
}
