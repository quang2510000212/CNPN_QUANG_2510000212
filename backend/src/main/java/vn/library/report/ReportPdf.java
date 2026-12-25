package vn.library.report;

import java.io.ByteArrayOutputStream;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import org.openpdf.text.Document;
import org.openpdf.text.Element;
import org.openpdf.text.Font;
import org.openpdf.text.PageSize;
import org.openpdf.text.Paragraph;
import org.openpdf.text.Phrase;
import org.openpdf.text.pdf.BaseFont;
import org.openpdf.text.pdf.ColumnText;
import org.openpdf.text.pdf.PdfPCell;
import org.openpdf.text.pdf.PdfPTable;
import org.openpdf.text.pdf.PdfPageEventHelper;
import org.openpdf.text.pdf.PdfWriter;
import vn.library.common.Money;
import vn.library.common.PdfFonts;

/** Báo cáo PDF khổ A4 ngang (FR-38): tiêu đề bảng lặp mỗi trang, có số trang. */
final class ReportPdf {

    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    private static final float MARGIN = 28;
    private static final float FONT_SIZE = 9;

    private ReportPdf() {}

    /** {@code exportedAt} là giờ Việt Nam. */
    static byte[] write(ReportData report, LocalDateTime exportedAt) {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (Document document =
                new Document(PageSize.A4.rotate(), MARGIN, MARGIN, MARGIN, MARGIN)) {
            PdfWriter.getInstance(document, bytes).setPageEvent(new PageNumber());
            document.open();
            document.add(centered(report.title(), new Font(PdfFonts.BOLD, 14)));
            document.add(centered(report.period(), new Font(PdfFonts.REGULAR, 10)));
            Paragraph exported =
                    centered("Xuất lúc " + TIME.format(exportedAt), new Font(PdfFonts.REGULAR, 10));
            exported.setSpacingAfter(10);
            document.add(exported);
            document.add(table(report));
        }
        return bytes.toByteArray();
    }

    private static PdfPTable table(ReportData report) {
        PdfPTable table = new PdfPTable(report.widths());
        table.setWidthPercentage(100);
        table.setHeaderRows(1);
        report.headers().forEach(header -> table.addCell(cell(header, PdfFonts.BOLD)));
        for (List<Object> row : report.rows()) {
            for (int column = 0; column < row.size(); column++) {
                table.addCell(
                        cell(
                                text(row.get(column), report.moneyColumns().contains(column)),
                                PdfFonts.REGULAR));
            }
        }
        // Bảng chỉ có dòng tiêu đề thì thư viện không vẽ ra, nên luôn cần một dòng thân.
        if (report.rows().isEmpty()) {
            PdfPCell empty = cell("Không có dữ liệu", PdfFonts.REGULAR);
            empty.setColspan(report.headers().size());
            table.addCell(empty);
        }
        return table;
    }

    private static String text(Object value, boolean isMoney) {
        return switch (value) {
            case null -> "";
            case LocalDate date -> DATE.format(date);
            case Number amount when isMoney -> Money.format(amount.longValue());
            default -> value.toString();
        };
    }

    private static Paragraph centered(String text, Font font) {
        Paragraph paragraph = new Paragraph(text, font);
        paragraph.setAlignment(Element.ALIGN_CENTER);
        return paragraph;
    }

    private static PdfPCell cell(String text, BaseFont font) {
        PdfPCell cell = new PdfPCell(new Phrase(text, new Font(font, FONT_SIZE)));
        cell.setPadding(4);
        // Dãn dòng để dấu chữ hoa không chạm dòng trên.
        cell.setLeading(0, 1.25f);
        return cell;
    }

    private static final class PageNumber extends PdfPageEventHelper {
        @Override
        public void onEndPage(PdfWriter writer, Document document) {
            ColumnText.showTextAligned(
                    writer.getDirectContent(),
                    Element.ALIGN_RIGHT,
                    new Phrase(
                            "Trang " + writer.getPageNumber(),
                            new Font(PdfFonts.REGULAR, FONT_SIZE)),
                    document.right(),
                    document.bottom() - 14,
                    0);
        }
    }
}
