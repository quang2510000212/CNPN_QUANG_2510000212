package vn.library.keycloak;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("app.keycloak")
public record KeycloakProperties(
        String adminUrl,
        String realm,
        String clientId,
        String clientSecret,
        Duration timeout,
        Duration emailTimeout) {}
