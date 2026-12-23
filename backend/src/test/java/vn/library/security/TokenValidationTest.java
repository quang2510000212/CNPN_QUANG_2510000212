package vn.library.security;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import vn.library.IntegrationTest;

// FR-04: chạy đúng bộ giải mã thật, khóa công khai lấy từ một JWKS giả thay cho Keycloak.
@AutoConfigureMockMvc
class TokenValidationTest extends IntegrationTest {

    private static final String ISSUER = "http://issuer.test/realms/library";
    private static final RSAKey KEY = generateKey();
    private static final HttpServer JWKS = startJwksServer();

    @Autowired private MockMvc mockMvc;

    @DynamicPropertySource
    static void oidc(DynamicPropertyRegistry registry) {
        registry.add("spring.security.oauth2.resourceserver.jwt.issuer-uri", () -> ISSUER);
        registry.add(
                "spring.security.oauth2.resourceserver.jwt.jwk-set-uri",
                () -> "http://127.0.0.1:" + JWKS.getAddress().getPort() + "/certs");
    }

    @AfterAll
    static void stopJwksServer() {
        JWKS.stop(0);
    }

    @Test
    void validTokenIsAccepted() throws Exception {
        // Qua được xác thực thì đường dẫn không tồn tại mới trả 404 thay vì 401.
        callWith(token(ISSUER, "library-web", Instant.now().plusSeconds(300)))
                .andExpect(status().isNotFound());
    }

    @Test
    void tokenFromAnotherIssuerIsRejected() throws Exception {
        expectRejected(
                token(
                        "http://evil.test/realms/library",
                        "library-web",
                        Instant.now().plusSeconds(300)));
    }

    @Test
    void tokenIssuedToAnotherClientIsRejected() throws Exception {
        expectRejected(token(ISSUER, "other-client", Instant.now().plusSeconds(300)));
    }

    @Test
    void expiredTokenIsRejected() throws Exception {
        expectRejected(token(ISSUER, "library-web", Instant.now().minusSeconds(600)));
    }

    private ResultActions callWith(String token) throws Exception {
        return mockMvc.perform(
                get("/api/khong-co").header(HttpHeaders.AUTHORIZATION, "Bearer " + token));
    }

    private void expectRejected(String token) throws Exception {
        callWith(token)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
    }

    private static String token(String issuer, String clientId, Instant expiresAt)
            throws JOSEException {
        JWTClaimsSet claims =
                new JWTClaimsSet.Builder()
                        .issuer(issuer)
                        .subject("5f0c0000-0000-0000-0000-000000000001")
                        .claim("azp", clientId)
                        .expirationTime(Date.from(expiresAt))
                        .build();
        SignedJWT jwt =
                new SignedJWT(
                        new JWSHeader.Builder(JWSAlgorithm.RS256).keyID(KEY.getKeyID()).build(),
                        claims);
        jwt.sign(new RSASSASigner(KEY));
        return jwt.serialize();
    }

    private static RSAKey generateKey() {
        try {
            return new RSAKeyGenerator(2048).keyID("test").generate();
        } catch (JOSEException e) {
            throw new IllegalStateException(e);
        }
    }

    private static HttpServer startJwksServer() {
        byte[] body = new JWKSet(KEY.toPublicJWK()).toString().getBytes(StandardCharsets.UTF_8);
        try {
            HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            server.createContext(
                    "/certs",
                    exchange -> {
                        exchange.sendResponseHeaders(200, body.length);
                        try (OutputStream output = exchange.getResponseBody()) {
                            output.write(body);
                        }
                    });
            server.start();
            return server;
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }
}
