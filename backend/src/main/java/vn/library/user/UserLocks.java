package vn.library.user;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/**
 * Khóa tư vấn của PostgreSQL, giữ tới hết giao dịch, để các thay đổi cùng một người dùng chạy lần
 * lượt: đọc Keycloak rồi ghi lại cả đối tượng mà không khóa thì lệnh sau ghi đè lệnh trước. Tiền tố
 * riêng để không trùng khóa vai trò ({@code RolePermissionRepository.lockRole}). Phải gọi trong
 * giao dịch, trước khi đọc Keycloak.
 */
@Component
class UserLocks {

    private final JdbcClient jdbc;

    UserLocks(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Khóa theo id đã chuẩn hóa (chữ thường). */
    void lockUser(String id) {
        lock("user:" + id);
    }

    /** Khóa theo tên đăng nhập, cho lúc tạo khi chưa có id. */
    void lockUsername(String username) {
        lock("username:" + username);
    }

    private void lock(String key) {
        jdbc.sql("SELECT pg_advisory_xact_lock(hashtext(?))")
                .param(key)
                .query((row, index) -> key)
                .single();
    }
}
