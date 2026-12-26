package vn.library.excel;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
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
            sheet.autoSizeColumn(column);
            sheet.setColumnWidth(column, Math.min(sheet.getColumnWidth(column), MAX_COLUMN_WIDTH));
        }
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
