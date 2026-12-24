package vn.library.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.ResultActions;

/** FR-13: ảnh bìa JPG, PNG; kiểm tra theo nội dung thật, không theo tên hay Content-Type. */
class BookCoverTest extends CatalogTestSupport {

    private long bookId;

    @BeforeEach
    void createBook() {
        bookId = insertBook("9786040000200", "Sách có bìa");
    }

    static byte[] image(String format) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(4, 4, BufferedImage.TYPE_INT_RGB), format, out);
        return out.toByteArray();
    }

    private ResultActions upload(String token, MockMultipartFile file) throws Exception {
        return mockMvc.perform(
                withToken(
                        multipart(HttpMethod.PUT, "/api/books/{id}/cover", bookId).file(file),
                        token));
    }

    private ResultActions upload(byte[] data, String filename, String contentType)
            throws Exception {
        return upload(librarian, new MockMultipartFile("file", filename, contentType, data));
    }

    // FR-13: tải PNG lên rồi ai cũng xem được; ảnh trả đúng loại, kèm nosniff.
    @Test
    void uploadedPngIsServedPubliclyWithNosniff() throws Exception {
        byte[] png = image("png");

        upload(png, "bia.png", "image/png").andExpect(status().isNoContent());

        mockMvc.perform(get("/api/books/{id}/cover", bookId))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.IMAGE_PNG))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(content().bytes(png));
    }

    // FR-13: Content-Type và tên file là do máy khách khai, nên nội dung mới là căn cứ.
    @Test
    void typeComesFromTheContentNotTheDeclaredNameOrType() throws Exception {
        byte[] jpeg = image("jpg");

        upload(jpeg, "bia.png", "image/png").andExpect(status().isNoContent());

        mockMvc.perform(get("/api/books/{id}/cover", bookId))
                .andExpect(content().contentType(MediaType.IMAGE_JPEG));
    }

    @Test
    void nonImageContentIsRejectedEvenIfNamedAsPng() throws Exception {
        upload("<html><script>alert(1)</script></html>".getBytes(), "bia.png", "image/png")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_FILE"))
                .andExpect(jsonPath("$.errors[0].field").value("file"));
        upload(image("gif"), "bia.jpg", "image/jpeg")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_FILE"));
        upload(new byte[0], "bia.png", "image/png")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_FILE"));
    }

    // FR-13: tối đa 2 MB; hơn thì 400 INVALID_FILE (không phải 413 hay 500).
    @Test
    void imageOverTwoMegabytesIsRejected() throws Exception {
        byte[] big = new byte[2 * 1024 * 1024 + 1];
        System.arraycopy(image("png"), 0, big, 0, 8);

        upload(big, "bia.png", "image/png")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_FILE"));
        byte[] fits = new byte[2 * 1024 * 1024];
        System.arraycopy(image("png"), 0, fits, 0, 8);
        upload(fits, "bia.png", "image/png").andExpect(status().isNoContent());
    }

    @Test
    void missingFilePartAndNonMultipartRequestAreBadRequests() throws Exception {
        mockMvc.perform(
                        withToken(
                                multipart(HttpMethod.PUT, "/api/books/{id}/cover", bookId),
                                librarian))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_FILE"));
        mockMvc.perform(
                        withToken(put("/api/books/{id}/cover", bookId), librarian)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_FILE"));
    }

    // FR-13: địa chỉ ảnh trong thẻ sách đổi khi thay ảnh, để trình duyệt không giữ ảnh cũ.
    @Test
    void coverUrlChangesWhenTheImageIsReplaced() throws Exception {
        getJson("/api/books/" + bookId, null).andExpect(jsonPath("$.coverUrl").doesNotExist());

        upload(image("png"), "a.png", "image/png");
        getJson("/api/books/" + bookId, null)
                .andExpect(jsonPath("$.coverUrl").value("/api/books/" + bookId + "/cover?v=1"));

        upload(image("jpg"), "b.jpg", "image/jpeg");
        getJson("/api/books?q=co bia", null)
                .andExpect(
                        jsonPath("$.items[0].coverUrl")
                                .value("/api/books/" + bookId + "/cover?v=2"));
    }

    @Test
    void missingCoverOrBookIsNotFound() throws Exception {
        mockMvc.perform(get("/api/books/{id}/cover", bookId)).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/books/{id}/cover", 999999)).andExpect(status().isNotFound());
        mockMvc.perform(
                        withToken(
                                multipart(HttpMethod.PUT, "/api/books/{id}/cover", 999999)
                                        .file(
                                                new MockMultipartFile(
                                                        "file",
                                                        "a.png",
                                                        "image/png",
                                                        image("png"))),
                                librarian))
                .andExpect(status().isNotFound());
    }

    @Test
    void readerCannotUploadAndAuditRecordsCreateThenUpdate() throws Exception {
        upload(reader, new MockMultipartFile("file", "a.png", "image/png", image("png")))
                .andExpect(status().isForbidden());

        upload(image("png"), "a.png", "image/png");
        upload(image("png"), "a.png", "image/png");

        assertThat(auditEntries())
                .extracting(entry -> entry.get("action"), entry -> entry.get("entity_type"))
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple("CREATE", "BOOK_COVER"),
                        org.assertj.core.groups.Tuple.tuple("UPDATE", "BOOK_COVER"));
    }

    // Xóa sách thì ảnh bìa đi theo (khóa ngoại ON DELETE CASCADE), không để lại ảnh mồ côi.
    @Test
    void deletingTheBookDeletesItsCover() throws Exception {
        upload(image("png"), "a.png", "image/png");

        deleteJson("/api/books/" + bookId, librarian).andExpect(status().isNoContent());

        assertThat(jdbc.queryForObject("SELECT count(*) FROM book_cover", Integer.class)).isZero();
    }
}
