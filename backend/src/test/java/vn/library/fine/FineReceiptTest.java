package vn.library.fine;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.IOException;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.openpdf.text.pdf.PdfDictionary;
import org.openpdf.text.pdf.PdfName;
import org.openpdf.text.pdf.PdfReader;
import org.openpdf.text.pdf.parser.PdfTextExtractor;
import vn.library.loan.LoanTestSupport;

/** FR-36: biên nhận PDF cho khoản phạt đã thu. */
class FineReceiptTest extends LoanTestSupport {

    private static final String VIETNAMESE_NAME = "Nguyễn Thị Ánh Tuyết Đỗ Đức Ưng";

    private long readerId;
    private long fineId;

    @BeforeEach
    void createPaidFine() {
        readerId = insertReader("bien-nhan", UUID.randomUUID());
        fineId = insertUnpaidFine(insertOpenLoanItem(readerId, "BC-1", today()), "LATE", 15_000);
        rename(VIETNAMESE_NAME, "Đường xưa mây trắng");
        jdbc.update(
                "UPDATE fine SET status = 'PAID', paid_at = '2027-01-05T09:30:00+07:00',"
                        + " paid_by = 'thuthu01' WHERE id = ?",
                fineId);
    }

    private void rename(String readerName, String bookTitle) {
        jdbc.update("UPDATE reader SET full_name = ? WHERE id = ?", readerName, readerId);
        jdbc.update("UPDATE book SET title = ? WHERE isbn = 'BC-1'", bookTitle);
    }

    private byte[] receipt() throws Exception {
        return getJson("/api/fines/" + fineId + "/receipt", librarian)
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "application/pdf"))
                .andExpect(
                        header().string(
                                        "Content-Disposition",
                                        "attachment; filename=\"bien-nhan-" + fineId + ".pdf\""))
                .andReturn()
                .getResponse()
                .getContentAsByteArray();
    }

    private static List<String> lines(byte[] pdf) throws IOException {
        try (PdfReader reader = new PdfReader(pdf)) {
            List<String> lines = new ArrayList<>();
            PdfTextExtractor extractor = new PdfTextExtractor(reader);
            for (int page = 1; page <= reader.getNumberOfPages(); page++) {
                String text =
                        Normalizer.normalize(extractor.getTextFromPage(page), Normalizer.Form.NFC);
                text.lines().forEach(lines::add);
            }
            return lines;
        }
    }

    /** Bỏ mọi khoảng trắng để so nội dung mà không phụ thuộc chỗ xuống dòng. */
    private static String squeeze(String text) {
        return text.replaceAll("\\s", "");
    }

    // FR-36: đúng tiếng Việt, đủ người nộp, sách, số tiền, thời điểm và người thu.
    @Test
    void printsThePaidFineInVietnamese() throws Exception {
        String text = squeeze(String.join(" ", lines(receipt())));

        assertThat(text)
                .contains(squeeze("BIÊN NHẬN THU TIỀN PHẠT"))
                .contains(squeeze(VIETNAMESE_NAME))
                .contains(squeeze("Đường xưa mây trắng"))
                .contains(squeeze(cardNumberOf(readerId)))
                .contains("BC-1")
                .contains(squeeze("Trả trễ"))
                .contains(squeeze("15.000 đ"))
                .contains(squeeze("05/01/2027 09:30"))
                .contains("thuthu01");
    }

    // FR-36: máy in ở quầy không có sẵn font tiếng Việt nên font phải nằm trong file.
    @Test
    void embedsTheFonts() throws Exception {
        List<String> fonts = new ArrayList<>();
        try (PdfReader reader = new PdfReader(receipt())) {
            for (int i = 1; i < reader.getXrefSize(); i++) {
                if (reader.getPdfObject(i) instanceof PdfDictionary font
                        && PdfName.FONTDESCRIPTOR.equals(font.getAsName(PdfName.TYPE))) {
                    assertThat(font.contains(PdfName.FONTFILE2)).isTrue();
                    fonts.add(font.getAsName(PdfName.FONTNAME).toString());
                }
            }
        }

        assertThat(fonts).hasSize(2).allMatch(name -> name.contains("LiberationSans"));
    }

    // Tên và tên sách dài hết cỡ của cột, không có khoảng trắng, vẫn phải xuống dòng trong trang.
    @Test
    void wrapsVeryLongNamesInsteadOfOverflowing() throws Exception {
        String name = "Ánh".repeat(85);
        String title = "Đ".repeat(500);
        rename(name, title);

        List<String> lines = lines(receipt());

        assertThat(squeeze(String.join("", lines))).contains(name);
        assertThat(String.join("", lines).chars().filter(c -> c == 'Đ').count())
                .isGreaterThanOrEqualTo(500);
        // Một dòng A5 cỡ chữ 11 không chứa nổi quá 80 ký tự.
        assertThat(lines).allSatisfy(line -> assertThat(line.length()).isLessThan(80));
    }

    // FR-36: chưa thu thì chưa có biên nhận.
    @Test
    void unpaidFineHasNoReceipt() throws Exception {
        jdbc.update(
                "UPDATE fine SET status = 'UNPAID', paid_at = NULL, paid_by = NULL WHERE id = ?",
                fineId);

        getJson("/api/fines/" + fineId + "/receipt", librarian)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("FINE_NOT_PAID"));
    }

    @Test
    void unknownFineIsNotFound() throws Exception {
        getJson("/api/fines/999999/receipt", librarian)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }
}
