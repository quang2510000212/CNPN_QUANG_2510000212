package vn.library.security;

import jakarta.servlet.DispatcherType;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.security.oauth2.resource.OAuth2ResourceServerProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.jwt.JwtClaimValidator;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
@EnableMethodSecurity
class SecurityConfig {

    @Bean
    SecurityFilterChain apiSecurity(HttpSecurity http, SecurityErrorWriter errorWriter)
            throws Exception {
        return http
                // Tắt CSRF: chỉ xác thực bằng header Bearer, trình duyệt không tự gửi kèm
                // như cookie nên trang khác không giả mạo được yêu cầu.
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(
                        session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(
                        requests ->
                                requests.dispatcherTypeMatchers(DispatcherType.ERROR)
                                        .permitAll()
                                        .requestMatchers(PublicEndpoints.ANY_METHOD)
                                        .permitAll()
                                        .requestMatchers(HttpMethod.GET, PublicEndpoints.GET_ONLY)
                                        .permitAll()
                                        .anyRequest()
                                        .authenticated())
                .oauth2ResourceServer(
                        server ->
                                server.jwt(Customizer.withDefaults())
                                        .authenticationEntryPoint(errorWriter)
                                        .accessDeniedHandler(errorWriter))
                .exceptionHandling(
                        handling ->
                                handling.authenticationEntryPoint(errorWriter)
                                        .accessDeniedHandler(errorWriter))
                .build();
    }

    // Khóa được tải từ jwk-set-uri (URL nội bộ) ở lần xác thực đầu tiên, không phải lúc khởi
    // động. issuer chỉ dùng để so với claim "iss" (địa chỉ công khai của Keycloak).
    @Bean
    JwtDecoder jwtDecoder(
            OAuth2ResourceServerProperties properties,
            @Value("${app.security.client-id}") String clientId) {
        NimbusJwtDecoder decoder =
                NimbusJwtDecoder.withJwkSetUri(properties.getJwt().getJwkSetUri()).build();
        decoder.setJwtValidator(
                new DelegatingOAuth2TokenValidator<>(
                        JwtValidators.createDefaultWithIssuer(properties.getJwt().getIssuerUri()),
                        new JwtClaimValidator<String>("azp", clientId::equals)));
        return decoder;
    }
}
