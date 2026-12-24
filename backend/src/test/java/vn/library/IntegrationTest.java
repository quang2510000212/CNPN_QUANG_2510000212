package vn.library;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.testcontainers.containers.PostgreSQLContainer;

/** Mọi test tích hợp dùng chung một PostgreSQL, khởi động một lần cho cả lượt chạy. */
// Lịch lấy sự kiện đăng nhập tắt trong test; test gọi LoginEventImporter trực tiếp.
@SpringBootTest(properties = "app.audit.login-events.enabled=false")
public abstract class IntegrationTest {

    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine");

    static {
        POSTGRES.start();
    }
}
