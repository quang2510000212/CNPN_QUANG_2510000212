package vn.library.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import vn.library.IntegrationTest;

@AutoConfigureMockMvc
class PublicEndpointsTest extends IntegrationTest {

    @Autowired private MockMvc mockMvc;

    // FR-11, FR-15, FR-16: khách tra cứu không cần đăng nhập: danh sách 200, sách không có thì 404,
    // không bao giờ 401.
    @ParameterizedTest
    @ValueSource(
            strings = {
                "/api/categories",
                "/api/authors",
                "/api/publishers",
                "/api/books",
                "/api/books/1",
                "/api/books/1/similar",
                "/api/books/1/cover"
            })
    void catalogReadsArePublic(String path) throws Exception {
        int status = mockMvc.perform(get(path)).andReturn().getResponse().getStatus();
        assertThat(status).isIn(200, 404);
    }

    // TC-04-04: đường dẫn không khai báo là công khai, kể cả không tồn tại, đều đòi đăng nhập.
    // NFR-04, FR-14, FR-18, FR-19: không để API quản lý sách lọt vào danh sách công khai.
    @ParameterizedTest
    @ValueSource(
            strings = {
                "/api/books/export",
                "/api/books/import-template",
                "/api/books/1/copies",
                "/api/me",
                "/actuator/env",
                "/api/khong-co-duong-dan-nay"
            })
    void everythingElseRequiresLogin(String path) throws Exception {
        mockMvc.perform(get(path)).andExpect(status().isUnauthorized());
    }

    @Test
    void writingToPublicPathsRequiresLogin() throws Exception {
        mockMvc.perform(post("/api/books")).andExpect(status().isUnauthorized());
    }

    // NFR-13: healthcheck của Docker gọi không kèm token.
    @Test
    void healthIsPublic() throws Exception {
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }

    // NFR-15: tài liệu OpenAPI mở được và cho nhập Bearer token.
    @Test
    void apiDocsArePublicAndDeclareBearerAuth() throws Exception {
        mockMvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andExpect(
                        jsonPath("$.components.securitySchemes.bearerAuth.scheme").value("bearer"));
        mockMvc.perform(get("/swagger-ui.html")).andExpect(status().is3xxRedirection());
    }
}
