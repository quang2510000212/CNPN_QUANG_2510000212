package vn.library.report;

import java.time.Clock;
import java.time.LocalDateTime;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.library.excel.ExcelWriter;

@RestController
@RequestMapping("/api/reports")
class ReportController {

    private final ReportService reports;
    private final Clock clock;

    ReportController(ReportService reports, Clock clock) {
        this.reports = reports;
        this.clock = clock;
    }

    // required = false: thiếu tham số vẫn phải qua kiểm quyền trước rồi mới báo 400.
    @GetMapping("/{type}")
    @PreAuthorize("hasAuthority('REPORT_VIEW')")
    ResponseEntity<byte[]> export(
            @PathVariable String type,
            @RequestParam(required = false) String format,
            @RequestParam(required = false) String from,
            @RequestParam(required = false) String to) {
        boolean isPdf = "pdf".equals(format);
        if (!isPdf && !"xlsx".equals(format)) {
            throw ReportService.invalid("format", "Định dạng phải là pdf hoặc xlsx");
        }
        ReportData report = reports.build(type, from, to);
        String filename = "bao-cao-" + type + "." + format;
        if (isPdf) {
            return ResponseEntity.ok()
                    .contentType(MediaType.APPLICATION_PDF)
                    .header(
                            HttpHeaders.CONTENT_DISPOSITION,
                            ContentDisposition.attachment().filename(filename).build().toString())
                    .body(ReportPdf.write(report, LocalDateTime.now(clock)));
        }
        return ExcelWriter.download(
                ExcelWriter.write(
                        new ExcelWriter.SheetData(
                                report.sheetName(), report.headers(), report.rows())),
                filename);
    }
}
