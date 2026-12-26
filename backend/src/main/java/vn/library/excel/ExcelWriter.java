package vn.library.excel;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.DataFormat;
import org.apache.poi.ss.usermodel.Font;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;

/**
 * Ghi file Excel (.xlsx) dùng chung cho export sách (FR-19), độc giả (FR-22), phiếu mượn (FR-39).
 *
 * <p>Ô chữ luôn ghi là chuỗi, kể cả khi bắt đầu bằng {@code =}, {@code +}, {@code -}, {@code @}:
 * Excel hiển thị đúng chữ đó chứ không chạy thành công thức, nên dữ liệu người dùng nhập không thể
 * thành công thức độc hại.
 */
public final class ExcelWriter {

    public static final String CONTENT_TYPE =
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    /** Giới hạn độ dài một ô của định dạng .xlsx. */
    private static final int MAX_CELL_LENGTH = 32_767;

    private static final int MAX_COLUMN_WIDTH = 60 * 256;

    /** Khoảng đệm hai bên chữ, tính theo ký tự. */
    private static final int COLUMN_PADDING = 2;

    /** Độ dài của ngày dạng dd/MM/yyyy. */
    private static final int DATE_LENGTH = 10;

    private ExcelWriter() {}

    /** Trả file .xlsx để trình duyệt tải về với tên {@code filename}. */
    public static ResponseEntity<byte[]> download(byte[] workbook, String filename) {
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(CONTENT_TYPE))
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(filename).build().toString())
                .body(workbook);
    }

    /**
     * @param textColumns cột (từ 0) được định dạng Text sẵn, để người dùng gõ số dài như ISBN vào
     *     không bị Excel đổi thành số khoa học
     * @param rows mỗi ô là {@link CharSequence} (ghi chuỗi), {@link Number} (ghi số), {@link
     *     LocalDate} (ghi ngày dd/MM/yyyy), {@code null} (ô trống); kiểu khác ghi bằng {@code
     *     toString()}
     */
    public record SheetData(
            String name,
            List<String> headers,
            List<? extends List<?>> rows,
            Set<Integer> textColumns) {

        public SheetData(String name, List<String> headers, List<? extends List<?>> rows) {
            this(name, headers, rows, Set.of());
        }
    }

    public static byte[] write(SheetData... sheets) {
        try (Workbook workbook = new XSSFWorkbook();
                ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Styles styles = new Styles(workbook);
            for (SheetData data : sheets) {
                writeSheet(workbook.createSheet(data.name()), data, styles);
            }
            workbook.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static void writeSheet(Sheet sheet, SheetData data, Styles styles) {
        Row header = sheet.createRow(0);
        for (int column = 0; column < data.headers().size(); column++) {
            Cell cell = header.createCell(column);
            cell.setCellValue(data.headers().get(column));
            cell.setCellStyle(styles.header);
            if (data.textColumns().contains(column)) {
                sheet.setDefaultColumnStyle(column, styles.text);
            }
        }
        int rowIndex = 1;
        for (List<?> values : data.rows()) {
            Row row = sheet.createRow(rowIndex++);
            for (int column = 0; column < values.size(); column++) {
                writeCell(row.createCell(column), values.get(column), styles);
            }
        }
        sheet.createFreezePane(0, 1);
        for (int column = 0; column < data.headers().size(); column++) {
            sheet.setColumnWidth(column, columnWidth(data, column));
        }
    }

    // Không dùng autoSizeColumn: nó đo bằng font của máy chạy (container không có Calibri) nên cột
    // bị hẹp khi mở bằng Excel.
    private static int columnWidth(SheetData data, int column) {
        // Tiêu đề in đậm nên rộng hơn chữ thường một chút.
        double longest = textWidth(data.headers().get(column)) * 1.1;
        for (List<?> values : data.rows()) {
            Object value = column < values.size() ? values.get(column) : null;
            double width =
                    switch (value) {
                        case null -> 0;
                        case Number number ->
                                BigDecimal.valueOf(number.doubleValue())
                                        .stripTrailingZeros()
                                        .toPlainString()
                                        .length();
                        case LocalDate date -> DATE_LENGTH;
                        default -> textWidth(value.toString());
                    };
            longest = Math.max(longest, width);
        }
        int characters = (int) Math.ceil(longest) + COLUMN_PADDING;
        return Math.min(characters * 256, MAX_COLUMN_WIDTH);
    }

    /** Độ rộng ước lượng của dòng dài nhất, đơn vị là bề rộng một chữ số. */
    private static double textWidth(String text) {
        return text.lines()
                .mapToDouble(line -> line.chars().mapToDouble(ExcelWriter::charWidth).sum())
                .max()
                .orElse(0);
    }

    private static double charWidth(int c) {
        if (c == 'M' || c == 'W' || c == 'm' || c == 'w' || c == '@') {
            return 1.8;
        }
        return Character.isUpperCase(c) ? 1.3 : 1;
    }

    private static void writeCell(Cell cell, Object value, Styles styles) {
        switch (value) {
            case null -> cell.setBlank();
            case Number number -> cell.setCellValue(number.doubleValue());
            case LocalDate date -> {
                cell.setCellValue(date);
                cell.setCellStyle(styles.date);
            }
            default -> {
                String text = value.toString();
                // setCellValue(String) tạo ô kiểu chuỗi, không bao giờ là công thức.
                cell.setCellValue(
                        text.length() > MAX_CELL_LENGTH
                                ? text.substring(0, MAX_CELL_LENGTH)
                                : text);
            }
        }
    }

    private static final class Styles {
        final CellStyle header;
        final CellStyle text;
        final CellStyle date;

        Styles(Workbook workbook) {
            DataFormat formats = workbook.createDataFormat();
            Font bold = workbook.createFont();
            bold.setBold(true);
            header = workbook.createCellStyle();
            header.setFont(bold);
            text = workbook.createCellStyle();
            text.setDataFormat(formats.getFormat("@"));
            date = workbook.createCellStyle();
            date.setDataFormat(formats.getFormat("dd/MM/yyyy"));
        }
    }
}
