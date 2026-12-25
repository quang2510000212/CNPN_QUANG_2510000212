package vn.library.fine;

import java.io.ByteArrayOutputStream;
import java.time.format.DateTimeFormatter;
import org.openpdf.text.Document;
import org.openpdf.text.Element;
import org.openpdf.text.Font;
import org.openpdf.text.PageSize;
import org.openpdf.text.Paragraph;
import org.openpdf.text.Phrase;
import org.openpdf.text.pdf.BaseFont;
import org.openpdf.text.pdf.PdfPCell;
import org.openpdf.text.pdf.PdfPTable;
import org.openpdf.text.pdf.PdfWriter;
import vn.library.common.Money;
import vn.library.common.PdfFonts;
import vn.library.common.TimeConfig;

/** Biên nhận thu phạt khổ A5 (FR-36). Chữ dài tự xuống dòng trong ô của bảng. */
final class FineReceipt {

    private static final DateTimeFormatter PAID_AT =
            DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm").withZone(TimeConfig.VIETNAM_ZONE);

    private FineReceipt() {}

    static byte[] write(FineResponse fine) {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (Document document = new Document(PageSize.A5, 36, 36, 36, 36)) {
            PdfWriter.getInstance(document, bytes);
            document.open();
            Paragraph title = new Paragraph("BIÊN NHẬN THU TIỀN PHẠT", new Font(PdfFonts.BOLD, 14));
            title.setAlignment(Element.ALIGN_CENTER);
            title.setSpacingAfter(16);
            document.add(title);

            PdfPTable table = new PdfPTable(new float[] {1, 2.2f});
            table.setWidthPercentage(100);
            row(table, "Số biên nhận", String.valueOf(fine.id()));
            row(table, "Độc giả", fine.reader().fullName());
            row(table, "Mã thẻ", fine.reader().cardNumber());
            row(table, "Sách", fine.book().title());
            row(table, "Mã vạch", fine.barcode());
            row(table, "Loại phạt", fine.type().label());
            row(table, "Số tiền", Money.format(fine.amount()));
            row(table, "Thời điểm thu", PAID_AT.format(fine.paidAt()));
            row(table, "Người thu", fine.paidBy());
            document.add(table);
        }
        return bytes.toByteArray();
    }

    private static void row(PdfPTable table, String label, String value) {
        table.addCell(cell(label, PdfFonts.BOLD));
        table.addCell(cell(value, PdfFonts.REGULAR));
    }

    private static PdfPCell cell(String text, BaseFont font) {
        PdfPCell cell = new PdfPCell(new Phrase(text, new Font(font, 11)));
        cell.setPadding(6);
        // Dãn dòng để dấu chữ hoa không chạm dòng trên.
        cell.setLeading(0, 1.25f);
        return cell;
    }
}
