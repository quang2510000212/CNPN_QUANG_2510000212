package vn.library.fine;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.text.NumberFormat;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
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
import org.springframework.core.io.ClassPathResource;
import vn.library.common.TimeConfig;

/** Biên nhận thu phạt khổ A5 (FR-36). Chữ dài tự xuống dòng trong ô của bảng. */
final class FineReceipt {

    private static final DateTimeFormatter PAID_AT =
            DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm").withZone(TimeConfig.VIETNAM_ZONE);

    // Font chuẩn của PDF không có dấu tiếng Việt nên phải nhúng font.
    private static final BaseFont REGULAR = embedded("LiberationSans-Regular.ttf");
    private static final BaseFont BOLD = embedded("LiberationSans-Bold.ttf");

    private FineReceipt() {}

    static byte[] write(FineResponse fine) {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (Document document = new Document(PageSize.A5, 36, 36, 36, 36)) {
            PdfWriter.getInstance(document, bytes);
            document.open();
            Paragraph title = new Paragraph("BIÊN NHẬN THU TIỀN PHẠT", new Font(BOLD, 14));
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
            row(table, "Loại phạt", label(fine.type()));
            row(table, "Số tiền", money(fine.amount()));
            row(table, "Thời điểm thu", PAID_AT.format(fine.paidAt()));
            row(table, "Người thu", fine.paidBy());
            document.add(table);
        }
        return bytes.toByteArray();
    }

    private static void row(PdfPTable table, String label, String value) {
        table.addCell(cell(label, BOLD));
        table.addCell(cell(value, REGULAR));
    }

    private static PdfPCell cell(String text, BaseFont font) {
        PdfPCell cell = new PdfPCell(new Phrase(text, new Font(font, 11)));
        cell.setPadding(6);
        // Dãn dòng để dấu chữ hoa không chạm dòng trên.
        cell.setLeading(0, 1.25f);
        return cell;
    }

    private static String label(FineType type) {
        return switch (type) {
            case LATE -> "Trả trễ";
            case DAMAGED -> "Hư hỏng";
            case LOST -> "Làm mất";
        };
    }

    private static String money(long amount) {
        return NumberFormat.getIntegerInstance(Locale.forLanguageTag("vi-VN")).format(amount)
                + " đ";
    }

    private static BaseFont embedded(String file) {
        try (InputStream font = new ClassPathResource("liberation/" + file).getInputStream()) {
            return BaseFont.createFont(
                    file, BaseFont.IDENTITY_H, BaseFont.EMBEDDED, true, font.readAllBytes(), null);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
