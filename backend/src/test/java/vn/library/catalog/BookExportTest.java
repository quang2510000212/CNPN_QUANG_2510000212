package vn.library.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;

/** FR-19: export sách ra Excel. */
class BookExportTest extends CatalogTestSupport {

    private Sheet export(String url, String token) throws Exception {
        byte[] bytes =
                mockMvc.perform(withToken(get(url), token))
                        .andExpect(status().isOk())
                        .andExpect(
                                header().string(
                                                "Content-Disposition",
                                                "attachment; filename=\"sach.xlsx\""))
                        .andReturn()
                        .getResponse()
                        .getContentAsByteArray();
        return open(bytes);
    }

    private static Sheet open(byte[] bytes) throws IOException {
        // Sổ làm việc đóng cùng bài test; đủ cho phạm vi đọc ngắn của test.
        return new XSSFWorkbook(new ByteArrayInputStream(bytes)).getSheetAt(0);
    }

    private static List<String> column(Sheet sheet, int index) {
        List<String> values = new ArrayList<>();
        for (int r = 1; r <= sheet.getLastRowNum(); r++) {
            values.add(sheet.getRow(r).getCell(index).getStringCellValue());
        }
        return values;
    }

    // Có dữ liệu: tiêu đề tiếng Việt, năm và giá là số, ISBN là chữ, số bản sao đúng.
    @Test
    void exportsBooksWithTypedCells() throws Exception {
        long bookId = insertBook("9780000000001", "Sách một");
        insertCopy(bookId, "C1", "AVAILABLE");
        insertCopy(bookId, "C2", "BORROWED");

        Sheet sheet = export("/api/books/export", librarian);

        assertThat(sheet.getRow(0).getCell(1).getStringCellValue()).isEqualTo("Tên sách");
        Row row = sheet.getRow(1);
        assertThat(row.getCell(0).getCellType()).isEqualTo(CellType.STRING);
        assertThat(row.getCell(0).getStringCellValue()).isEqualTo("9780000000001");
        assertThat(row.getCell(5).getCellType()).isEqualTo(CellType.NUMERIC);
        assertThat(row.getCell(5).getNumericCellValue()).isEqualTo(2020);
        assertThat(row.getCell(6).getCellType()).isEqualTo(CellType.NUMERIC);
        assertThat(row.getCell(6).getNumericCellValue()).isEqualTo(50000);
        assertThat(row.getCell(8).getNumericCellValue()).isEqualTo(2);
        assertThat(row.getCell(9).getNumericCellValue()).isEqualTo(1);
    }

    // Lọc đúng như danh sách; mới thêm xếp trước.
    @Test
    void appliesTheListFiltersAndOrdersNewestFirst() throws Exception {
        insertBook("9780000000001", "Mèo con");
        insertBook("9780000000002", "Chó con");
        insertBook("9780000000003", "Mèo lớn");

        assertThat(column(export("/api/books/export?q=meo", librarian), 1))
                .containsExactly("Mèo lớn", "Mèo con");
        assertThat(column(export("/api/books/export", librarian), 1))
                .containsExactly("Mèo lớn", "Chó con", "Mèo con");
    }

    // Ô bắt đầu bằng = + - @ chỉ là chữ, không thành công thức.
    @Test
    void textStartingWithFormulaCharactersStaysText() throws Exception {
        insertBook("9780000000001", "=SUM(1+1)");
        insertBook("9780000000002", "@cmd");

        Sheet sheet = export("/api/books/export", librarian);

        for (int r = 1; r <= sheet.getLastRowNum(); r++) {
            Cell cell = sheet.getRow(r).getCell(1);
            assertThat(cell.getCellType()).isEqualTo(CellType.STRING);
        }
        assertThat(column(sheet, 1)).containsExactlyInAnyOrder("=SUM(1+1)", "@cmd");
    }

    // Vượt 5.000 sách thì chỉ xuất 5.000 dòng đầu.
    @Test
    void stopsAtTheRowLimit() throws Exception {
        insertBook("9780000000001", "Đầu tiên");
        jdbc.update(
                "INSERT INTO book (isbn, title, category_id, publisher_id, publish_year, price)"
                        + " SELECT 'X' || g, 'Sách ' || g, c.id, p.id, 2020, 1000"
                        + " FROM generate_series(1, 5000) g, category c, publisher p LIMIT 5000");

        Sheet sheet = export("/api/books/export", librarian);

        assertThat(sheet.getLastRowNum()).isEqualTo(BookExportController.MAX_ROWS);
    }

    @Test
    void readerCannotExport() throws Exception {
        mockMvc.perform(withToken(get("/api/books/export"), reader))
                .andExpect(status().isForbidden());
    }
}
