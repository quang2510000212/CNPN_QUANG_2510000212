package vn.library.security;

import static org.assertj.core.api.Assertions.assertThat;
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
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import vn.library.LibraryApplication;
import vn.library.RealTokenTest;

/**
 * NFR-04, FR-04, TC-04-01: mỗi API của ứng dụng × khách và ba vai trò, trên ma trận khởi tạo.
 *
 * <p>Thêm API mới: thêm một dòng vào {@link #API}, chép từ docs/permission-matrix.md mục 3. Quên
 * thêm thì {@link #everyEndpointIsInTheMatrix()} đỏ.
 */
class ApiPermissionMatrixTest extends RealTokenTest {

    private static final String GUEST = "GUEST";
    private static final List<String> CALLERS = List.of(GUEST, "ADMIN", "LIBRARIAN", "READER");

    /**
     * Kết quả theo thứ tự {@link #CALLERS}; OK là qua được lớp kiểm tra quyền. {@code body} phải
     * đúng dạng, vì Spring kiểm dữ liệu trước khi kiểm quyền.
     */
    private record Api(HttpMethod method, String path, String expected, String body) {}

    private static final List<Api> API =
            List.of(
                    api(HttpMethod.GET, "/api/me", "401 OK OK OK"),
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
                    api(HttpMethod.GET, "/api/audit-logs", "401 OK 403 403"));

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
        MockHttpServletRequestBuilder call = request(method, path.replaceAll("\\{[^}]+}", "1"));
        if (body != null) {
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
