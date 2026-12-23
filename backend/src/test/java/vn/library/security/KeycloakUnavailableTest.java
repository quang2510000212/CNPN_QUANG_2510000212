package vn.library.security;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import vn.library.IntegrationTest;
import vn.library.RealTokenTest;

@AutoConfigureMockMvc
class KeycloakUnavailableTest extends IntegrationTest {

    @Autowired private MockMvc mockMvc;

    // Cổng 1 không có ai nghe: coi như Keycloak đang tắt.
    @DynamicPropertySource
    static void unreachableKeys(DynamicPropertyRegistry registry) {
        registry.add(
                "spring.security.oauth2.resourceserver.jwt.jwk-set-uri",
                () -> "http://127.0.0.1:1/certs");
    }

    // Hợp đồng API mục 1: Keycloak không phản hồi là 502, không phải 500 hay "phiên hết hạn".
    @Test
    void unreachableKeyEndpointIsBadGateway() throws Exception {
        String token = RealTokenTest.sign(RealTokenTest.claims("READER"));

        mockMvc.perform(get("/api/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.code").value("KEYCLOAK_UNAVAILABLE"))
                .andExpect(jsonPath("$.errors").isArray());
    }
}
