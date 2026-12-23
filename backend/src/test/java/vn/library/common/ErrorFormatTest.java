package vn.library.common;

import static org.hamcrest.Matchers.empty;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.DispatcherType;
import jakarta.servlet.RequestDispatcher;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import vn.library.IntegrationTest;

// FR-04, hợp đồng API mục 1: giao diện chỉ xử lý một dạng lỗi duy nhất.
@AutoConfigureMockMvc
class ErrorFormatTest extends IntegrationTest {

    @Autowired private MockMvc mockMvc;

    @Test
    void missingTokenIsUnauthenticated() throws Exception {
        expectError(mockMvc.perform(get("/test/protected")), 401, "UNAUTHENTICATED")
                .andExpect(jsonPath("$.errors", empty()));
    }

    // FR-04: đăng nhập rồi vẫn phải có đúng mã quyền.
    @Test
    void methodSecurityWithoutPermissionIsForbidden() throws Exception {
        expectError(mockMvc.perform(signedIn(get("/test/protected"))), 403, "FORBIDDEN");
    }

    @Test
    void methodSecurityWithPermissionIsAllowed() throws Exception {
        mockMvc.perform(
                        get("/test/protected")
                                .with(jwt().authorities(new SimpleGrantedAuthority("LOAN_CREATE"))))
                .andExpect(status().isOk());
    }

    @Test
    void unknownPathIsNotFound() throws Exception {
        expectError(mockMvc.perform(signedIn(get("/api/khong-co"))), 404, "NOT_FOUND");
    }

    @Test
    void invalidBodyReportsTheField() throws Exception {
        expectError(mockMvc.perform(json("{\"name\":\"\"}")), 400, "VALIDATION_ERROR")
                .andExpect(jsonPath("$.errors[0].field").value("name"));
    }

    @Test
    void invalidParameterReportsTheParameter() throws Exception {
        expectError(mockMvc.perform(signedIn(get("/test/number?page=-1"))), 400, "VALIDATION_ERROR")
                .andExpect(jsonPath("$.errors[0].field").value("page"));
    }

    @Test
    void malformedJsonAndWrongTypeAreValidationErrors() throws Exception {
        expectError(mockMvc.perform(json("{")), 400, "VALIDATION_ERROR");
        expectError(
                mockMvc.perform(signedIn(get("/test/number?page=abc"))), 400, "VALIDATION_ERROR");
    }

    @Test
    void unsupportedMethodIsRejected() throws Exception {
        expectError(mockMvc.perform(signedIn(post("/test/business"))), 405, "METHOD_NOT_ALLOWED");
    }

    @Test
    void businessErrorKeepsItsStatusCodeAndDetails() throws Exception {
        expectError(mockMvc.perform(signedIn(get("/test/business"))), 409, "CONFLICT")
                .andExpect(jsonPath("$.message").value("Dữ liệu đã tồn tại"))
                .andExpect(jsonPath("$.errors[0].code").value("DUPLICATE"));
    }

    // NFR-06: lỗi nội bộ không được để lộ chi tiết ra ngoài.
    @Test
    void unexpectedErrorHidesDetails() throws Exception {
        expectError(mockMvc.perform(signedIn(get("/test/crash"))), 500, "INTERNAL_ERROR")
                .andExpect(content().string(Matchers.not(Matchers.containsString("bí mật"))));
    }

    @Test
    void errorsRaisedOutsideControllersUseTheSameFormat() throws Exception {
        expectError(
                mockMvc.perform(
                        get("/error")
                                .requestAttr(RequestDispatcher.ERROR_STATUS_CODE, 500)
                                .with(
                                        request -> {
                                            request.setDispatcherType(DispatcherType.ERROR);
                                            return request;
                                        })),
                500,
                "INTERNAL_ERROR");
    }

    private static MockHttpServletRequestBuilder signedIn(MockHttpServletRequestBuilder request) {
        return request.with(jwt());
    }

    private static MockHttpServletRequestBuilder json(String body) {
        return signedIn(post("/test/validate"))
                .contentType(MediaType.APPLICATION_JSON)
                .content(body);
    }

    private static ResultActions expectError(ResultActions result, int status, String code)
            throws Exception {
        return result.andExpect(status().is(status))
                .andExpect(jsonPath("$.status").value(status))
                .andExpect(jsonPath("$.code").value(code))
                .andExpect(jsonPath("$.message").isNotEmpty())
                .andExpect(jsonPath("$.errors").isArray());
    }
}
