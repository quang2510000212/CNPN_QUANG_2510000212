package vn.library.security;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.util.Date;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;
import vn.library.RealTokenTest;

// FR-04, TC-04-02: chỉ token do đúng Keycloak cấp, còn hạn, đúng client mới được vào.
class TokenValidationTest extends RealTokenTest {

    @Test
    void validTokenIsAccepted() throws Exception {
        // Qua được xác thực thì đường dẫn không tồn tại mới trả 404 thay vì 401.
        callWith(sign(claims())).andExpect(status().isNotFound());
    }

    @Test
    void tokenFromAnotherIssuerIsRejected() throws Exception {
        expectRejected(sign(claims().issuer("http://evil.test/realms/library")));
    }

    @Test
    void tokenIssuedToAnotherClientIsRejected() throws Exception {
        expectRejected(sign(claims().claim("azp", "other-client")));
    }

    @Test
    void expiredTokenIsRejected() throws Exception {
        expectRejected(sign(claims().expirationTime(Date.from(Instant.now().minusSeconds(600)))));
    }

    @Test
    void tokenSignedByAnotherKeyIsRejected() throws Exception {
        expectRejected(sign(claims(), generateKey()));
    }

    private ResultActions callWith(String token) throws Exception {
        return mockMvc.perform(withToken(get("/api/khong-co"), token));
    }

    private void expectRejected(String token) throws Exception {
        callWith(token)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
    }
}
