package vn.library.user;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("app.keycloak")
record KeycloakProperties(
        String adminUrl, String realm, String clientId, String clientSecret, Duration timeout) {}
