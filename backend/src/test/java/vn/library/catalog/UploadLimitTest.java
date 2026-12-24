package vn.library.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;

/**
 * Giới hạn multipart của Spring (mặc định 1 MB) chỉ có hiệu lực với máy chủ thật, MockMvc không qua
 * nó, nên test này chạy trên cổng ngẫu nhiên.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class UploadLimitTest extends CatalogTestSupport {

    @LocalServerPort private int port;

    private HttpResponse<String> putCover(long bookId, byte[] file) throws Exception {
        String boundary = "----test" + System.nanoTime();
        ByteArrayOutputStream body = new ByteArrayOutputStream();
        body.write(
                ("--"
                                + boundary
                                + "\r\nContent-Disposition: form-data; name=\"file\";"
                                + " filename=\"a.png\"\r\nContent-Type: image/png\r\n\r\n")
                        .getBytes());
        body.write(file);
        body.write(("\r\n--" + boundary + "--\r\n").getBytes());
        HttpRequest request =
                HttpRequest.newBuilder(
                                URI.create(
                                        "http://localhost:"
                                                + port
                                                + "/api/books/"
                                                + bookId
                                                + "/cover"))
                        .header("Authorization", "Bearer " + librarian)
                        .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                        .PUT(HttpRequest.BodyPublishers.ofByteArray(body.toByteArray()))
                        .build();
        return HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString());
    }

    // FR-13, FR-18: file vượt giới hạn 5 MB của máy chủ là 400 INVALID_FILE, không phải 413 hay
    // 500.
    @Test
    void fileOverTheServerLimitIsInvalidFileNotPayloadTooLarge() throws Exception {
        long bookId = insertBook("9786040000300", "Sách");

        HttpResponse<String> response = putCover(bookId, new byte[5 * 1024 * 1024 + 1024]);

        assertThat(response.statusCode()).isEqualTo(400);
        assertThat(response.body()).contains("\"code\":\"INVALID_FILE\"");
    }

    // Ảnh 1,5 MB trước đây bị cắt ở mức 1 MB mặc định của Spring.
    @Test
    void imageBetweenOneAndTwoMegabytesIsAccepted() throws Exception {
        long bookId = insertBook("9786040000301", "Sách");
        byte[] file = new byte[1_500_000];
        System.arraycopy(BookCoverTest.image("png"), 0, file, 0, 8);

        assertThat(putCover(bookId, file).statusCode()).isEqualTo(204);
    }
}
