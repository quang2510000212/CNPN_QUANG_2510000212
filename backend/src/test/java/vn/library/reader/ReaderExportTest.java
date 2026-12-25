package vn.library.reader;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.ByteArrayInputStream;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;

/** FR-22: export độc giả ra Excel. */
class ReaderExportTest extends ReaderApiTestSupport {

    private static final LocalDate EXPIRY = LocalDate.of(2099, 1, 15);
    private static final LocalDate PAST = LocalDate.of(2020, 1, 15);

    private Sheet export(String query) throws Exception {
        byte[] bytes =
                mockMvc.perform(withToken(get("/api/readers/export" + query), librarian))
                        .andExpect(status().isOk())
                        .andExpect(
                                header().string(
                                                "Content-Disposition",
                                                "attachment; filename=\"doc-gia.xlsx\""))
                        .andReturn()
                        .getResponse()
                        .getContentAsByteArray();
        return new XSSFWorkbook(new ByteArrayInputStream(bytes)).getSheetAt(0);
    }

    private static List<String> column(Sheet sheet, int index) {
        List<String> values = new ArrayList<>();
        for (int r = 1; r <= sheet.getLastRowNum(); r++) {
            values.add(sheet.getRow(r).getCell(index).getStringCellValue());
        }
        return values;
    }

    // Thủ thư mở file đọc được như trên màn hình: nhãn tiếng Việt, hạn thẻ là ô ngày.
    @Test
    void exportsReadersWithVietnameseLabelsAndTypedCells() throws Exception {
        insertReader("Nguyễn Văn An", "an", "STUDENT", "ACTIVE", EXPIRY);

        Sheet sheet = export("?q=readers.test");

        assertThat(sheet.getRow(0))
                .extracting(cell -> cell.getStringCellValue())
                .containsExactly(
                        "Mã thẻ",
                        "Họ tên",
                        "Email",
                        "Số điện thoại",
                        "Loại",
                        "Hạn thẻ",
                        "Trạng thái",
                        "Đang mượn",
                        "Khoản phạt chưa đóng");
        Row row = sheet.getRow(1);
        assertThat(row.getCell(1).getStringCellValue()).isEqualTo("Nguyễn Văn An");
        assertThat(row.getCell(4).getStringCellValue()).isEqualTo("Sinh viên");
        assertThat(row.getCell(5).getCellType()).isEqualTo(CellType.NUMERIC);
        assertThat(row.getCell(5).getLocalDateTimeCellValue().toLocalDate()).isEqualTo(EXPIRY);
        assertThat(row.getCell(6).getStringCellValue()).isEqualTo("Đang hoạt động");
        assertThat(row.getCell(7).getNumericCellValue()).isZero();
        assertThat(row.getCell(8).getNumericCellValue()).isZero();
    }

    // Thẻ khóa đã hết hạn vẫn ghi "Đã khóa", giống cột Trạng thái của SCR-09.
    @Test
    void statusDistinguishesLockedAndExpiredCards() throws Exception {
        insertReader("Hết hạn", "a", "LECTURER", "ACTIVE", PAST);
        insertReader("Bị khóa", "b", "STUDENT", "LOCKED", PAST);

        assertThat(column(export("?q=readers.test"), 6)).containsExactly("Hết hạn", "Đã khóa");
    }

    // File chứa đúng tập đang lọc trên màn hình, mọi trang chứ không chỉ 20 dòng đầu.
    @Test
    void appliesTheListFiltersAndIgnoresPaging() throws Exception {
        for (int i = 0; i < 25; i++) {
            insertReader("Sinh viên " + i, "sv" + i, "STUDENT", "ACTIVE", EXPIRY);
        }
        insertReader("Giảng viên", "gv", "LECTURER", "ACTIVE", EXPIRY);
        insertReader("Sinh viên khóa", "khoa", "STUDENT", "LOCKED", EXPIRY);

        Sheet sheet =
                export(
                        "?q=readers.test&type=STUDENT&status=ACTIVE&page=1&size=5&sort=fullName,desc");

        assertThat(sheet.getLastRowNum()).isEqualTo(25);
        assertThat(column(sheet, 0)).isSorted();
        assertThat(column(sheet, 4)).containsOnly("Sinh viên");
    }

    // Tên bắt đầu bằng = là chữ, không thành công thức chạy trên máy thủ thư.
    @Test
    void textStartingWithFormulaCharactersStaysText() throws Exception {
        insertReader("=SUM(1+1)", "formula", "STUDENT", "ACTIVE", EXPIRY);

        Row row = export("?q=readers.test").getRow(1);

        assertThat(row.getCell(1).getCellType()).isEqualTo(CellType.STRING);
        assertThat(row.getCell(1).getStringCellValue()).isEqualTo("=SUM(1+1)");
    }

    @Test
    void readerCannotExport() throws Exception {
        mockMvc.perform(withToken(get("/api/readers/export"), reader))
                .andExpect(status().isForbidden());
    }
}
