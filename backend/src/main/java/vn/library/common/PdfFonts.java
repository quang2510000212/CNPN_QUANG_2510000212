package vn.library.common;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import org.openpdf.text.pdf.BaseFont;
import org.springframework.core.io.ClassPathResource;

/**
 * Font nhúng dùng chung cho mọi file PDF (FR-36, FR-38). Font chuẩn của PDF không có dấu tiếng Việt
 * nên phải nhúng font.
 */
public final class PdfFonts {

    public static final BaseFont REGULAR = embedded("LiberationSans-Regular.ttf");
    public static final BaseFont BOLD = embedded("LiberationSans-Bold.ttf");

    private PdfFonts() {}

    private static BaseFont embedded(String file) {
        try (InputStream font = new ClassPathResource("liberation/" + file).getInputStream()) {
            return BaseFont.createFont(
                    file, BaseFont.IDENTITY_H, BaseFont.EMBEDDED, true, font.readAllBytes(), null);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
