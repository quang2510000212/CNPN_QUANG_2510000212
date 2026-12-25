package vn.library.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import vn.library.LibraryApplication;
import vn.library.RealTokenTest;

/**
 * NFR-04, FR-04, TC-04-01: mỗi API của ứng dụng × khách và ba vai trò, trên ma trận khởi tạo.
 *
 * <p>Thêm API mới: thêm một dòng vào {@link #API}, chép từ Confluence "Ma trận phân quyền" mục 3.
 * Quên thêm thì {@link #everyEndpointIsInTheMatrix()} đỏ.
 */
class ApiPermissionMatrixTest extends RealTokenTest {

    private static final String GUEST = "GUEST";
    private static final List<String> CALLERS = List.of(GUEST, "ADMIN", "LIBRARIAN", "READER");

    /**
     * Kết quả theo thứ tự {@link #CALLERS}; OK là qua được lớp kiểm tra quyền. {@code body} phải
     * đúng dạng, vì Spring kiểm dữ liệu trước khi kiểm quyền.
     */
    private record Api(HttpMethod method, String path, String expected, String body) {}

    private static final String CATALOG_BODY = "{\"name\":\"TMP_MATRIX\"}";

    private static final String MULTIPART = "multipart/form-data";

    private static final String BOOK_BODY =
            "{\"isbn\":\"TMP\",\"title\":\"T\",\"authorIds\":[1],\"categoryId\":1,"
                    + "\"publisherId\":1,\"publishYear\":2020,\"price\":1000}";

    private static final List<Api> API =
            List.of(
                    api(HttpMethod.GET, "/api/me", "401 OK OK OK"),
                    api(
                            HttpMethod.PUT,
                            "/api/me/profile",
                            "401 OK OK OK",
                            "{\"fullName\":\"Ma Trận\"}"),
                    api(HttpMethod.GET, "/api/me/recommendations", "401 OK OK OK"),
                    api(HttpMethod.GET, "/api/me/notifications", "401 OK OK OK"),
                    api(HttpMethod.GET, "/api/me/notifications/unread-count", "401 OK OK OK"),
                    api(HttpMethod.POST, "/api/me/notifications/{id}/read", "401 OK OK OK"),
                    api(HttpMethod.POST, "/api/me/notifications/read-all", "401 OK OK OK"),
                    api(HttpMethod.GET, "/api/roles", "401 OK 403 403"),
                    api(
                            HttpMethod.POST,
                            "/api/roles",
                            "401 OK 403 403",
                            "{\"name\":\"TMP_MATRIX\"}"),
                    api(HttpMethod.PUT, "/api/roles/{name}", "401 OK 403 403", "{}"),
                    api(HttpMethod.DELETE, "/api/roles/{name}", "401 OK 403 403"),
                    api(HttpMethod.GET, "/api/permissions", "401 OK 403 403"),
                    api(HttpMethod.GET, "/api/role-permissions", "401 OK 403 403"),
                    api(
                            HttpMethod.PUT,
                            "/api/roles/{name}/permissions",
                            "401 OK 403 403",
                            "{\"permissionCodes\":[]}"),
                    api(HttpMethod.GET, "/api/readers", "401 OK OK 403"),
                    api(HttpMethod.GET, "/api/readers/{id}", "401 OK OK 403"),
                    api(HttpMethod.GET, "/api/readers/export", "401 OK OK 403"),
                    api(
                            HttpMethod.POST,
                            "/api/readers",
                            "401 OK OK 403",
                            "{\"fullName\":\"Ma Trận\",\"email\":\"ma-tran@readers.test\","
                                    + "\"type\":\"STUDENT\",\"cardExpiryDate\":\"2999-01-01\"}"),
                    api(
                            HttpMethod.PUT,
                            "/api/readers/{id}",
                            "401 OK OK 403",
                            "{\"fullName\":\"Ma Trận\",\"email\":\"ma-tran@readers.test\","
                                    + "\"type\":\"STUDENT\"}"),
                    api(
                            HttpMethod.POST,
                            "/api/readers/{id}/extend-card",
                            "401 OK OK 403",
                            "{\"months\":1}"),
                    api(
                            HttpMethod.PUT,
                            "/api/readers/{id}/status",
                            "401 OK OK 403",
                            "{\"status\":\"ACTIVE\"}"),
                    api(HttpMethod.GET, "/api/users", "401 OK 403 403"),
                    api(
                            HttpMethod.POST,
                            "/api/users",
                            "401 OK 403 403",
                            "{\"username\":\"ma-tran\",\"email\":\"ma-tran@example.com\","
                                    + "\"firstName\":\"Ma\",\"lastName\":\"Trận\","
                                    + "\"temporaryPassword\":\"Mat-khau-1234\",\"roles\":[\"READER\"]}"),
                    api(HttpMethod.GET, "/api/users/{id}", "401 OK 403 403"),
                    api(
                            HttpMethod.PUT,
                            "/api/users/{id}",
                            "401 OK 403 403",
                            "{\"email\":\"ma-tran@example.com\",\"firstName\":\"Ma\","
                                    + "\"lastName\":\"Trận\"}"),
                    api(
                            HttpMethod.PUT,
                            "/api/users/{id}/enabled",
                            "401 OK 403 403",
                            "{\"enabled\":true}"),
                    api(
                            HttpMethod.PUT,
                            "/api/users/{id}/roles",
                            "401 OK 403 403",
                            "{\"roles\":[\"READER\"]}"),
                    api(HttpMethod.POST, "/api/users/{id}/reset-password", "401 OK 403 403"),
                    api(HttpMethod.GET, "/api/audit-logs", "401 OK 403 403"),
                    // Sprint 3: quy định, mượn, gia hạn
                    api(HttpMethod.GET, "/api/loan-rules", "401 OK OK OK"),
                    api(HttpMethod.GET, "/api/loans/eligibility", "401 OK OK 403"),
                    api(
                            HttpMethod.POST,
                            "/api/loans",
                            "401 OK OK 403",
                            "{\"cardNumber\":\"TMP\",\"barcodes\":[\"TMP\"]}"),
                    api(HttpMethod.GET, "/api/loans", "401 OK OK 403"),
                    api(HttpMethod.GET, "/api/loans/{id}", "401 OK OK 403"),
                    api(HttpMethod.GET, "/api/loans/export", "401 OK OK 403"),
                    api(HttpMethod.GET, "/api/dashboard/summary", "401 OK OK 403"),
                    api(HttpMethod.GET, "/api/dashboard/loans-by-month", "401 OK OK 403"),
                    api(HttpMethod.GET, "/api/dashboard/top-books", "401 OK OK 403"),
                    api(HttpMethod.GET, "/api/dashboard/category-share", "401 OK OK 403"),
                    api(HttpMethod.GET, "/api/reports/{type}", "401 OK OK 403"),
                    api(HttpMethod.GET, "/api/reservations", "401 OK OK 403"),
                    api(HttpMethod.GET, "/api/me/reservations", "401 OK 403 OK"),
                    api(HttpMethod.POST, "/api/me/reservations", "401 OK 403 OK", "{\"bookId\":1}"),
                    api(HttpMethod.POST, "/api/me/reservations/{id}/cancel", "401 OK 403 OK"),
                    api(HttpMethod.GET, "/api/books/{id}/reservation-eligibility", "401 OK 403 OK"),
                    api(HttpMethod.POST, "/api/me/loan-items/{id}/renew", "401 OK 403 OK"),
                    api(HttpMethod.GET, "/api/me/loan-items", "401 OK 403 OK"),
                    api(HttpMethod.GET, "/api/me/fines", "401 OK 403 OK"),
                    api(
                            HttpMethod.PUT,
                            "/api/loan-rules",
                            "401 OK 403 403",
                            "{\"loanDays\":14,\"maxBooksStudent\":5,\"maxBooksLecturer\":10,"
                                    + "\"finePerDay\":5000,\"damageFineRate\":0.5,"
                                    + "\"lostFineRate\":1,\"holdDays\":3,\"maxRenewals\":1}"),
                    // Sprint 2, DEV C: danh mục, sách (Confluence "Ma trận phân quyền" mục 3)
                    api(HttpMethod.GET, "/api/categories", "OK OK OK OK"),
                    api(HttpMethod.POST, "/api/categories", "401 OK OK 403", CATALOG_BODY),
                    api(HttpMethod.PUT, "/api/categories/{id}", "401 OK OK 403", CATALOG_BODY),
                    api(HttpMethod.DELETE, "/api/categories/{id}", "401 OK OK 403"),
                    api(HttpMethod.GET, "/api/authors", "OK OK OK OK"),
                    api(HttpMethod.POST, "/api/authors", "401 OK OK 403", CATALOG_BODY),
                    api(HttpMethod.PUT, "/api/authors/{id}", "401 OK OK 403", CATALOG_BODY),
                    api(HttpMethod.DELETE, "/api/authors/{id}", "401 OK OK 403"),
                    api(HttpMethod.GET, "/api/publishers", "OK OK OK OK"),
                    api(HttpMethod.POST, "/api/publishers", "401 OK OK 403", CATALOG_BODY),
                    api(HttpMethod.PUT, "/api/publishers/{id}", "401 OK OK 403", CATALOG_BODY),
                    api(HttpMethod.DELETE, "/api/publishers/{id}", "401 OK OK 403"),
                    api(HttpMethod.GET, "/api/books", "OK OK OK OK"),
                    api(HttpMethod.GET, "/api/books/{id}", "OK OK OK OK"),
                    api(HttpMethod.GET, "/api/books/{id}/similar", "OK OK OK OK"),
                    api(HttpMethod.GET, "/api/books/{id}/cover", "OK OK OK OK"),
                    multipartApi(HttpMethod.PUT, "/api/books/{id}/cover", "401 OK OK 403"),
                    api(HttpMethod.GET, "/api/books/import-template", "401 OK OK 403"),
                    api(HttpMethod.GET, "/api/books/export", "401 OK OK 403"),
                    multipartApi(HttpMethod.POST, "/api/books/import", "401 OK OK 403"),
                    api(HttpMethod.POST, "/api/books", "401 OK OK 403", BOOK_BODY),
                    api(HttpMethod.PUT, "/api/books/{id}", "401 OK OK 403", BOOK_BODY),
                    api(HttpMethod.DELETE, "/api/books/{id}", "401 OK OK 403"),
                    api(HttpMethod.GET, "/api/books/{id}/copies", "401 OK OK 403"),
                    api(
                            HttpMethod.POST,
                            "/api/books/{id}/copies",
                            "401 OK OK 403",
                            "{\"barcode\":\"TMP\"}"),
                    api(
                            HttpMethod.PUT,
                            "/api/copies/{id}",
                            "401 OK OK 403",
                            "{\"status\":\"AVAILABLE\"}"),
                    api(HttpMethod.DELETE, "/api/copies/{id}", "401 OK OK 403"),
                    // Sprint 3: mượn trả
                    api(HttpMethod.GET, "/api/loan-items/open", "401 OK OK 403"),
                    api(
                            HttpMethod.POST,
                            "/api/returns",
                            "401 OK OK 403",
                            "{\"items\":[{\"loanItemId\":1,\"condition\":\"GOOD\"}]}"),
                    api(HttpMethod.GET, "/api/fines", "401 OK OK 403"),
                    api(HttpMethod.POST, "/api/fines/{id}/pay", "401 OK OK 403"),
                    api(HttpMethod.GET, "/api/fines/{id}/receipt", "401 OK OK 403"));

    /**
     * Yêu cầu multipart có phần file (Spring đọc phần này trước khi kiểm quyền); nội dung sai nên
     * sau quyền là 400.
     */
    private static Api multipartApi(HttpMethod method, String path, String expected) {
        return api(method, path, expected, MULTIPART);
    }

    private static Api api(HttpMethod method, String path, String expected) {
        return api(method, path, expected, null);
    }

    private static Api api(HttpMethod method, String path, String expected, String body) {
        return new Api(method, path, expected, body);
    }

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping handlerMapping;

    static Stream<Arguments> calls() {
        return API.stream()
                .flatMap(
                        api -> {
                            String[] expected = api.expected().split(" ");
                            return CALLERS.stream()
                                    .map(
                                            caller ->
                                                    Arguments.of(
                                                            api.method(),
                                                            api.path(),
                                                            api.body(),
                                                            caller,
                                                            expected[CALLERS.indexOf(caller)]));
                        });
    }

    @ParameterizedTest(name = "{0} {1} bởi {3}: {4}")
    @MethodSource("calls")
    void accessMatchesTheMatrix(
            HttpMethod method, String path, String body, String caller, String expected)
            throws Exception {
        // Biến đường dẫn chỉ cần một giá trị hợp lệ về dạng.
        String url = path.replaceAll("\\{[^}]+}", "1");
        MockHttpServletRequestBuilder call =
                MULTIPART.equals(body)
                        ? multipart(method, url)
                                .file(
                                        new MockMultipartFile(
                                                "file",
                                                "x.bin",
                                                "application/octet-stream",
                                                new byte[] {1}))
                        : request(method, url);
        if (body != null && !MULTIPART.equals(body)) {
            call.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        if (!caller.equals(GUEST)) {
            withToken(call, sign(claims(caller)));
        }

        int status = mockMvc.perform(call).andReturn().getResponse().getStatus();

        if (expected.equals("OK")) {
            assertThat(status).isNotIn(401, 403).isLessThan(500);
        } else {
            assertThat(status).isEqualTo(Integer.parseInt(expected));
        }
    }

    // NFR-04: API mới không được lọt khỏi test phân quyền. API công khai cũng phải khai ở đây.
    @Test
    void everyEndpointIsInTheMatrix() {
        Set<String> declared =
                API.stream()
                        .map(api -> api.method() + " " + api.path())
                        .collect(Collectors.toSet());
        List<String> missing = new ArrayList<>();
        handlerMapping
                .getHandlerMethods()
                .forEach(
                        (mapping, handler) -> {
                            if (!isApplicationCode(handler)) {
                                return;
                            }
                            // Không khai phương thức HTTP thì không có dòng nào khớp, nên đỏ.
                            Set<?> methods = mapping.getMethodsCondition().getMethods();
                            for (String path : mapping.getPatternValues()) {
                                Stream<?> verbs =
                                        methods.isEmpty() ? Stream.of("ANY") : methods.stream();
                                verbs.map(verb -> verb + " " + path)
                                        .filter(endpoint -> !declared.contains(endpoint))
                                        .forEach(missing::add);
                            }
                        });
        // Trang lỗi nội bộ: chỉ cho qua khi server tự chuyển tiếp tới, không phải API.
        missing.remove("ANY /error");

        assertThat(missing).isEmpty();
    }

    private static boolean isApplicationCode(HandlerMethod handler) {
        return handler.getBeanType()
                .getProtectionDomain()
                .getCodeSource()
                .equals(LibraryApplication.class.getProtectionDomain().getCodeSource());
    }
}
