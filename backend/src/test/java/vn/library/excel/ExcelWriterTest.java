package vn.library.excel;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Phần ghi Excel dùng chung cho FR-19, FR-22, FR-39. */
class ExcelWriterTest {

    // Kiến trúc mục 7: chữ bắt đầu bằng = + - @ là dữ liệu người dùng nhập; ghi thành công thức thì
    // mở file ra sẽ chạy lệnh. Phải là ô chuỗi.
    @ParameterizedTest
    @ValueSource(strings = {"=1+1", "+1", "-1", "@SUM(A1)", "=HYPERLINK(\"http://x\")"})
    void textStartingWithFormulaCharactersStaysText(String text) throws IOException {
        byte[] bytes =
                ExcelWriter.write(
                        new ExcelWriter.SheetData("S", List.of("Cột"), List.of(List.of(text))));
        Workbook[] holder = new Workbook[1];
        try (Workbook ignored = (holder[0] = new XSSFWorkbook(new ByteArrayInputStream(bytes)))) {
            Cell cell = holder[0].getSheetAt(0).getRow(1).getCell(0);

            assertThat(cell.getCellType()).isEqualTo(CellType.STRING);
            assertThat(cell.getStringCellValue()).isEqualTo(text);
        }
    }

    @Test
    void numbersDatesNullsAndLongTextAreWrittenByType() throws IOException {
        String tooLong = "x".repeat(40_000);
        byte[] bytes =
                ExcelWriter.write(
                        new ExcelWriter.SheetData(
                                "S",
                                List.of("A", "B", "C", "D", "E"),
                                List.of(
                                        Arrays.asList(
                                                85000L,
                                                LocalDate.of(2027, 1, 15),
                                                null,
                                                tooLong,
                                                7)),
                                Set.of(0)));
        Workbook[] holder = new Workbook[1];
        try (Workbook ignored = (holder[0] = new XSSFWorkbook(new ByteArrayInputStream(bytes)))) {
            Sheet sheet = holder[0].getSheetAt(0);

            assertThat(sheet.getRow(0).getCell(0).getStringCellValue()).isEqualTo("A");
            assertThat(sheet.getRow(1).getCell(0).getNumericCellValue()).isEqualTo(85000d);
            assertThat(sheet.getRow(1).getCell(1).getLocalDateTimeCellValue().toLocalDate())
                    .isEqualTo(LocalDate.of(2027, 1, 15));
            assertThat(sheet.getRow(1).getCell(2).getCellType()).isEqualTo(CellType.BLANK);
            assertThat(sheet.getRow(1).getCell(3).getStringCellValue()).hasSize(32_767);
            assertThat(sheet.getRow(1).getCell(4).getNumericCellValue()).isEqualTo(7d);
            assertThat(sheet.getColumnStyle(0).getDataFormatString()).isEqualTo("@");
        }
    }

    // CQ2-217: độ rộng tính theo số ký tự, không theo font của máy chạy. Đơn vị là 1/256 ký tự.
    @Test
    void columnWidthsFitTheLongestContent() throws IOException {
        String name = "nguyễn thị thanh hương lê thị";
        String capitals = "NGUYỄN THỊ THANH HƯƠNG";
        String lines = "a".repeat(20) + "\n" + "b".repeat(8);
        byte[] bytes =
                ExcelWriter.write(
                        new ExcelWriter.SheetData(
                                "S",
                                List.of("Trả", "Tên", "Hoa", "Dòng", "Dài"),
                                List.of(
                                        List.of(
                                                LocalDate.of(2027, 1, 15),
                                                name,
                                                capitals,
                                                lines,
                                                "x".repeat(200)))));
        try (Workbook workbook = new XSSFWorkbook(new ByteArrayInputStream(bytes))) {
            Sheet sheet = workbook.getSheetAt(0);

            // dd/MM/yyyy là 10 ký tự, cộng đệm 2.
            assertThat(sheet.getColumnWidth(0)).isEqualTo(12 * 256);
            assertThat(sheet.getColumnWidth(1)).isEqualTo((name.length() + 2) * 256);
            assertThat(sheet.getColumnWidth(2)).isGreaterThan((capitals.length() + 4) * 256);
            assertThat(sheet.getColumnWidth(3)).isEqualTo(22 * 256);
            assertThat(sheet.getColumnWidth(4)).isEqualTo(60 * 256);
        }
    }
}
