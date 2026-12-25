package vn.library.report;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.text.Normalizer;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.openpdf.text.pdf.PdfReader;
import org.openpdf.text.pdf.parser.PdfTextExtractor;
import vn.library.loan.LoanTestSupport;

/** FR-38: báo cáo mượn trả, quá hạn, tiền phạt. */
class ReportApiTest extends LoanTestSupport {

    private static final LocalDate FROM = LocalDate.of(2026, 3, 1);
    private static final LocalDate TO = LocalDate.of(2026, 3, 31);
    private static final String PERIOD = "&from=2026-03-01&to=2026-03-31";

    private long readerId;

    @BeforeEach
    void seedReader() {
        readerId = insertReader("bao-cao", UUID.randomUUID());
    }

    private byte[] download(String type, String format, String query) throws Exception {
        return getJson("/api/reports/" + type + "?format=" + format + query, librarian)
                .andExpect(status().isOk())
                .andExpect(
                        header().string(
                                        "Content-Disposition",
                                        "attachment; filename=\"bao-cao-"
                                                + type
                                                + "."
                                                + format
                                                + "\""))
                .andReturn()
                .getResponse()
                .getContentAsByteArray();
    }

    private Sheet excel(String type, String query) throws Exception {
        return new XSSFWorkbook(new ByteArrayInputStream(download(type, "xlsx", query)))
                .getSheetAt(0);
    }

    private static List<String> pages(byte[] pdf) throws IOException {
        try (PdfReader reader = new PdfReader(pdf)) {
            assertThat(reader.getPageSizeWithRotation(1).getWidth())
                    .isGreaterThan(reader.getPageSizeWithRotation(1).getHeight());
            List<String> pages = new ArrayList<>();
            PdfTextExtractor extractor = new PdfTextExtractor(reader);
            for (int page = 1; page <= reader.getNumberOfPages(); page++) {
                pages.add(
                        Normalizer.normalize(extractor.getTextFromPage(page), Normalizer.Form.NFC)
                                .replaceAll("\\s", ""));
            }
            return pages;
        }
    }

    private static List<String> column(Sheet sheet, int index) {
        List<String> values = new ArrayList<>();
        for (int r = 1; r <= sheet.getLastRowNum(); r++) {
            Cell cell = sheet.getRow(r).getCell(index);
            values.add(cell.getStringCellValue());
        }
        return values;
    }

    private long loanOn(String barcode, LocalDate borrowedDate) {
        return insertOpenLoanItem(readerId, barcode, borrowedDate.plusDays(14));
    }

    private void returnAt(long itemId, String time) {
        jdbc.update(
                "UPDATE loan_item SET returned_at = CAST(? AS timestamptz),"
                        + " return_condition = 'GOOD', returned_by = 'thuthu01' WHERE id = ?",
                time,
                itemId);
    }

    private void fineAt(long itemId, String type, long amount, String createdAt) {
        long fineId = insertUnpaidFine(itemId, type, amount);
        jdbc.update(
                "UPDATE fine SET created_at = CAST(? AS timestamptz) WHERE id = ?",
                createdAt,
                fineId);
    }

    // Lượt mượn thuộc kỳ khi mượn hoặc trả trong kỳ, tính cả ngày đầu và ngày cuối (giờ VN).
    @Test
    void loanReportIncludesBorrowedOrReturnedInThePeriod() throws Exception {
        loanOn("FIRST", FROM);
        loanOn("LAST", TO);
        loanOn("BEFORE", FROM.minusDays(1));
        loanOn("AFTER", TO.plusDays(1));
        returnAt(loanOn("BACK-FIRST", FROM.minusDays(20)), "2026-03-01T00:00:00+07:00");
        returnAt(loanOn("BACK-LAST", FROM.minusDays(10)), "2026-03-31T23:59:00+07:00");
        returnAt(loanOn("BACK-EARLY", FROM.minusDays(30)), "2026-02-28T23:59:00+07:00");

        Sheet sheet = excel("loans", PERIOD);

        assertThat(column(sheet, 4))
                .containsExactlyInAnyOrder("FIRST", "LAST", "BACK-FIRST", "BACK-LAST");
        assertThat(column(sheet, 8)).containsOnly("Đang mượn", "Bình thường");
        assertThat(sheet.getRow(0).getCell(8).getStringCellValue()).isEqualTo("Tình trạng");
        Row first = sheet.getRow(1);
        assertThat(first.getCell(5).getCellType()).isEqualTo(CellType.NUMERIC);
    }

    // Quá hạn lấy tại thời điểm xuất, không theo kỳ; phạt dự kiến đúng quy định đang áp dụng.
    @Test
    void overdueReportIgnoresThePeriodAndEstimatesTheFine() throws Exception {
        insertOpenLoanItem(readerId, "LATE3", today().minusDays(3));
        insertOpenLoanItem(readerId, "TODAY", today());
        returnAt(
                insertOpenLoanItem(readerId, "DONE", today().minusDays(9)),
                "2026-03-01T00:00:00+07:00");

        Sheet sheet = excel("overdue", "&from=abc");

        assertThat(sheet.getLastRowNum()).isEqualTo(1);
        Row row = sheet.getRow(1);
        assertThat(row.getCell(3).getStringCellValue()).isEqualTo("LATE3");
        assertThat(row.getCell(5).getNumericCellValue()).isEqualTo(3);
        assertThat(row.getCell(6).getNumericCellValue()).isEqualTo(15_000);
    }

    // Tổng phát sinh = đã thu + chưa thu, chỉ gồm khoản phát sinh trong kỳ theo giờ Việt Nam.
    @Test
    void fineReportTotalsTheFinesCreatedInThePeriod() throws Exception {
        long item = loanOn("F1", FROM);
        fineAt(item, "LATE", 5_000, "2026-03-01T00:00:00+07:00");
        fineAt(item, "DAMAGED", 25_000, "2026-03-31T23:59:00+07:00");
        fineAt(loanOn("F2", FROM), "LATE", 9_000, "2026-04-01T00:00:00+07:00");
        jdbc.update(
                "UPDATE fine SET status = 'PAID', paid_at = '2026-04-02T08:00:00+07:00',"
                        + " paid_by = 'thuthu01' WHERE type = 'DAMAGED'");

        Sheet sheet = excel("fines", PERIOD);

        assertThat(sheet.getLastRowNum()).isEqualTo(5);
        assertThat(sheet.getRow(1).getCell(4).getStringCellValue()).isEqualTo("Trả trễ");
        assertThat(sheet.getRow(2).getCell(6).getStringCellValue()).isEqualTo("Đã đóng");
        assertThat(sheet.getRow(2).getCell(9).getStringCellValue()).isEqualTo("thuthu01");
        assertThat(List.of(3, 4, 5))
                .extracting(r -> sheet.getRow(r).getCell(5).getNumericCellValue())
                .containsExactly(30_000.0, 25_000.0, 5_000.0);
        assertThat(pages(download("fines", "pdf", PERIOD)).get(0))
                .contains("BÁOCÁOTIỀNPHẠT", "01/03/2026-31/03/2026", "Tổngphátsinh", "30.000đ");
    }

    // Báo cáo dài: mỗi trang có tiêu đề bảng và số trang, chữ tiếng Việt đọc được.
    @Test
    void pdfRepeatsTheHeaderAndNumbersEveryPage() throws Exception {
        for (int i = 0; i < 60; i++) {
            loanOn("P" + i, FROM);
        }

        List<String> pages = pages(download("loans", "pdf", PERIOD));

        assertThat(pages).hasSizeGreaterThan(1);
        assertThat(pages.get(0)).contains("BÁOCÁOMƯỢNTRẢ", "Xuấtlúc", "Độcgiảbao-cao");
        for (int page = 0; page < pages.size(); page++) {
            assertThat(pages.get(page)).contains("Mãphiếu", "Ngàymượn", "Trang" + (page + 1));
        }
    }

    // Kỳ không có dữ liệu vẫn ra file đọc được, không lỗi.
    @Test
    void emptyReportsStillProduceFiles() throws Exception {
        assertThat(excel("loans", PERIOD).getLastRowNum()).isZero();
        assertThat(pages(download("loans", "pdf", PERIOD)).get(0))
                .contains("Mãphiếu", "Khôngcódữliệu");
    }

    // Tên sách bắt đầu bằng = là chữ, không thành công thức.
    @Test
    void textStartingWithFormulaCharactersStaysText() throws Exception {
        loanOn("FX", FROM);
        jdbc.update("UPDATE book SET title = '=SUM(1+1)' WHERE isbn = 'FX'");

        Cell title = excel("loans", PERIOD).getRow(1).getCell(3);

        assertThat(title.getCellType()).isEqualTo(CellType.STRING);
        assertThat(title.getStringCellValue()).isEqualTo("=SUM(1+1)");
    }

    // Kỳ tối đa 366 ngày tính cả hai đầu.
    @Test
    void periodIsLimitedTo366Days() throws Exception {
        download("loans", "xlsx", "&from=2024-01-01&to=2024-12-31");
        download("loans", "xlsx", "&from=2026-03-01&to=2026-03-01");
        rejected(
                "loans?format=xlsx&from=2024-01-01&to=2025-01-01",
                "to",
                "Kỳ báo cáo tối đa 366 ngày");
    }

    @Test
    void invalidRequestsAreRejectedByField() throws Exception {
        rejected("loans?format=pdf&to=2026-03-01", "from", "Vui lòng chọn kỳ báo cáo");
        rejected("fines?format=pdf&from=2026-03-01", "to", "Vui lòng chọn kỳ báo cáo");
        rejected(
                "fines?format=pdf&from=2026-03-02&to=2026-03-01",
                "from",
                "Ngày đầu không được sau ngày cuối");
        rejected("loans?format=pdf&from=01/03/2026&to=2026-03-01", "from", "Ngày không hợp lệ");
        rejected("overdue", "format", "Định dạng phải là pdf hoặc xlsx");
        rejected("overdue?format=csv", "format", "Định dạng phải là pdf hoặc xlsx");
        rejected("books?format=pdf", "type", "Loại báo cáo không hợp lệ");
    }

    private void rejected(String path, String field, String message) throws Exception {
        getJson("/api/reports/" + path, librarian)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[0].field").value(field))
                .andExpect(jsonPath("$.errors[0].message").value(message));
    }
}
