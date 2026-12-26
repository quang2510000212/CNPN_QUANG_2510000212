package vn.library;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.test.context.TestPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;

/** Mọi test tích hợp dùng chung một PostgreSQL, khởi động một lần cho cả lượt chạy. */
// Các tác vụ hẹn giờ tắt trong test; test gọi thẳng LoginEventImporter, DueReminderJob. Đặt ở
// @TestPropertySource vì lớp con khai @SpringBootTest riêng sẽ thay cả thuộc tính của lớp cha.
@SpringBootTest
@TestPropertySource(
        properties = {
            "app.audit.login-events.enabled=false",
            "app.reservation.expiry.enabled=false",
            "app.notification.due-reminder.enabled=false"
        })
public abstract class IntegrationTest {

    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine");

    static {
        POSTGRES.start();
    }
}
