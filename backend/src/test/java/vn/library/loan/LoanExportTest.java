package vn.library.loan;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.ByteArrayInputStream;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import vn.library.security.PermissionService;

/** FR-39: export phiếu mượn ra Excel. */
class LoanExportTest extends LoanTestSupport {

    @Autowired private PermissionService permissions;

    private Sheet export(String query) throws Exception {
        byte[] bytes =
                getJson("/api/loans/export" + query, librarian)
                        .andExpect(status().isOk())
                        .andExpect(
                                header().string(
                                                "Content-Disposition",
                                                "attachment; filename=\"phieu-muon.xlsx\""))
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

    // Đủ cột của SCR-12; ngày lập là ô ngày để thủ thư lọc, sắp xếp trong Excel.
    @Test
    void exportsLoansWithTypedCells() throws Exception {
        long readerId = insertReader("an", UUID.randomUUID());
        insertOpenLoanItem(readerId, "B1", today().minusDays(1));

        Sheet sheet = export("");

        assertThat(sheet.getRow(0))
                .extracting(cell -> cell.getStringCellValue())
                .containsExactly(
                        "Mã phiếu",
                        "Mã thẻ",
                        "Độc giả",
                        "Số sách",
                        "Ngày lập",
                        "Người lập",
                        "Trạng thái",
                        "Quá hạn");
        Row row = sheet.getRow(1);
        assertThat(row.getCell(0).getCellType()).isEqualTo(CellType.NUMERIC);
        assertThat(row.getCell(1).getStringCellValue()).isEqualTo(cardNumberOf(readerId));
        assertThat(row.getCell(2).getStringCellValue()).isEqualTo("Độc giả an");
        assertThat(row.getCell(3).getNumericCellValue()).isEqualTo(1);
        assertThat(row.getCell(4).getLocalDateTimeCellValue().toLocalDate())
                .isEqualTo(today().minusDays(15));
        assertThat(row.getCell(5).getStringCellValue()).isEqualTo("thuthu01");
        assertThat(row.getCell(6).getStringCellValue()).isEqualTo("Đang mượn");
        assertThat(row.getCell(7).getStringCellValue()).isEqualTo("Có");
    }

    // File khớp đúng tập đang lọc trên SCR-12, mọi trang.
    @Test
    void appliesTheListFiltersAndIgnoresPaging() throws Exception {
        long an = insertReader("an", UUID.randomUUID());
        long binh = insertReader("binh", UUID.randomUUID());
        LocalDate future = today().plusDays(5);
        insertOpenLoanItem(an, "B1", today().minusDays(1));
        insertOpenLoanItem(an, "B2", future);
        long returned = insertOpenLoanItem(binh, "B3", future);
        jdbc.update(
                "UPDATE loan_item SET returned_at = now(), return_condition = 'GOOD', returned_by = 'thuthu01'"
                        + " WHERE id = ?",
                returned);

        assertThat(export("?page=1&size=1").getLastRowNum()).isEqualTo(3);
        assertThat(column(export("?readerQuery=độc giả an"), 2))
                .containsExactly("Độc giả an", "Độc giả an");
        assertThat(column(export("?status=RETURNED"), 6)).containsExactly("Đã trả");
        assertThat(column(export("?status=OPEN&overdue=false"), 7)).containsExactly("Không");
        assertThat(column(export("?overdue=true"), 7)).containsExactly("Có");
    }

    // CH-01: xem báo cáo không đủ để lấy danh sách phiếu mượn của độc giả.
    @Test
    void reportPermissionAloneCannotExportLoans() throws Exception {
        jdbc.update("INSERT INTO role_permission VALUES ('TMP_REPORTER', 'REPORT_VIEW')");
        permissions.evictAfterCommit();
        try {
            getJson("/api/loans/export", sign(claims("TMP_REPORTER")))
                    .andExpect(status().isForbidden());
        } finally {
            jdbc.update("DELETE FROM role_permission WHERE role_name = 'TMP_REPORTER'");
            permissions.evictAfterCommit();
        }
    }
}
