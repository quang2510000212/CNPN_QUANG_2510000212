package vn.library.catalog;

import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.apache.poi.openxml4j.util.ZipSecureFile;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.web.multipart.MultipartFile;
import vn.library.common.BusinessException;

/** Đọc file .xlsx import sách thành các dòng chữ (FR-18). Chưa kiểm nội dung từng dòng. */
final class BookImportParser {

    /**
     * Dung lượng tối đa một phần trong file .xlsx sau khi bung. POI mặc định chỉ chặn khi nén quá
     * 100 lần, nên file dưới 5 MB vẫn bung được vài trăm MB và làm tràn bộ nhớ. File thật 5.000
     * dòng chỉ bung vài MB. Đặt một lần khi nạp lớp, trước mọi lần đọc; áp dụng cho cả {@code new
     * XSSFWorkbook(InputStream)} vì POI kiểm trong luồng đọc zip.
     */
    static final long MAX_EXPANDED_ENTRY_BYTES = 50L * 1024 * 1024;

    static {
        ZipSecureFile.setMaxEntrySize(MAX_EXPANDED_ENTRY_BYTES);
    }

    private BookImportParser() {}

    /**
     * @throws BusinessException {@code INVALID_FILE} nếu file hỏng, không phải .xlsx hoặc sai mẫu
     */
    static List<ImportRow> parse(MultipartFile file) {
        if (file.isEmpty()) {
            throw BusinessException.invalidFile("File trống");
        }
        if (file.getSize() > BookImportFormat.MAX_BYTES) {
            throw BusinessException.invalidFile("File quá lớn, tối đa 5 MB");
        }
        try (InputStream in = file.getInputStream();
                XSSFWorkbook workbook = new XSSFWorkbook(in)) {
            if (workbook.getNumberOfSheets() == 0) {
                throw BusinessException.invalidFile("File không có trang tính nào");
            }
            Sheet sheet = workbook.getSheetAt(0);
            checkHeader(sheet.getRow(0));
            List<ImportRow> rows = new ArrayList<>();
            for (int index = 1; index <= sheet.getLastRowNum(); index++) {
                Row row = sheet.getRow(index);
                if (row != null) {
                    ImportRow parsed = readRow(row);
                    // Dòng trống hoàn toàn (kể cả toàn khoảng trắng) không phải dữ liệu.
                    if (!parsed.isBlank()) {
                        rows.add(parsed);
                    }
                }
            }
            return rows;
        } catch (BusinessException e) {
            throw e;
        } catch (IOException | RuntimeException e) {
            // Không phải .xlsx, bị cắt cụt, mã hóa hoặc zip bomb: POI ném nhiều loại ngoại lệ.
            throw BusinessException.invalidFile("File không phải Excel .xlsx hợp lệ");
        } catch (OutOfMemoryError e) {
            // Chỉ khi file qua được giới hạn bung nhưng vẫn quá nặng cho một lần đọc.
            throw BusinessException.invalidFile("File quá lớn để đọc");
        }
    }

    private static void checkHeader(Row header) {
        for (int column = 0; column < BookImportFormat.HEADERS.size(); column++) {
            String expected = BookImportFormat.HEADERS.get(column);
            Cell cell = header == null ? null : header.getCell(column);
            String actual =
                    cell != null && cell.getCellType() == CellType.STRING
                            ? cell.getStringCellValue()
                            : null;
            if (actual == null || !normalize(actual).equals(normalize(expected))) {
                throw BusinessException.invalidFile(
                        "Sai mẫu: cột " + (column + 1) + " phải có tiêu đề \"" + expected + "\"");
            }
        }
    }

    private static String normalize(String header) {
        return header.strip().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }

    private static ImportRow readRow(Row row) {
        List<String> cells = new ArrayList<>();
        List<ImportRow.CellProblem> problems = new ArrayList<>();
        for (int column = 0; column < BookImportFormat.HEADERS.size(); column++) {
            cells.add(readCell(row.getCell(column), column, problems));
        }
        return new ImportRow(row.getRowNum() + 1, cells, problems);
    }

    /**
     * Ô số và ô chữ đều đọc được: Excel hay lưu ISBN, năm, giá, mã vạch dạng số, nên số được viết
     * ra đủ chữ số, không ở dạng khoa học và không có đuôi ".0".
     */
    private static String readCell(Cell cell, int column, List<ImportRow.CellProblem> problems) {
        if (cell == null) {
            return null;
        }
        return switch (cell.getCellType()) {
            case STRING ->
                    column == BookImportFormat.PRICE
                            ? priceText(blankToNull(cell.getStringCellValue()), column, problems)
                            : blankToNull(cell.getStringCellValue());
            case NUMERIC -> numberText(cell.getNumericCellValue(), column, problems);
            case BLANK -> null;
            case FORMULA -> problem(column, "không được dùng công thức", problems);
            default -> problem(column, "giá trị ô không hợp lệ", problems);
        };
    }

    /**
     * Giá ghi bằng chữ: chữ số liền ("85000") hoặc nhóm nghìn đúng ba chữ số ("85.000"). Dạng khác
     * là lỗi, không đoán: "85.5", "85,000", "1e5", "-5". Ô số không đi qua đây.
     */
    private static String priceText(String text, int column, List<ImportRow.CellProblem> problems) {
        if (text == null || text.matches("\\d+")) {
            return text;
        }
        if (text.matches("\\d{1,3}(\\.\\d{3})+")) {
            return text.replace(".", "");
        }
        return problem(column, "phải là số nguyên, viết 85000 hoặc 85.000", problems);
    }

    private static String numberText(
            double value, int column, List<ImportRow.CellProblem> problems) {
        if (!Double.isFinite(value)) {
            return problem(column, "giá trị ô không hợp lệ", problems);
        }
        return BigDecimal.valueOf(value).stripTrailingZeros().toPlainString();
    }

    private static String problem(int column, String reason, List<ImportRow.CellProblem> problems) {
        problems.add(
                new ImportRow.CellProblem(
                        column, BookImportFormat.HEADERS.get(column) + ": " + reason));
        return null;
    }

    private static String blankToNull(String text) {
        return text == null || text.isBlank() ? null : text.strip();
    }
}
