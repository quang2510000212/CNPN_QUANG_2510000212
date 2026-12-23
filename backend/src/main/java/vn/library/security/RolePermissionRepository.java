package vn.library.security;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/**
 * Bảng {@code role_permission}. Ai sửa bảng này phải gọi {@link PermissionService} để xóa cache.
 */
@Repository
public class RolePermissionRepository {

    private final JdbcClient jdbc;

    RolePermissionRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Toàn bộ ma trận: tên vai trò và các mã quyền của nó. */
    public Map<String, Set<String>> findMatrix() {
        record Grant(String role, String permission) {}
        List<Grant> grants =
                jdbc.sql("SELECT role_name, permission_code FROM role_permission")
                        .query((row, index) -> new Grant(row.getString(1), row.getString(2)))
                        .list();
        return grants.stream()
                .collect(
                        Collectors.groupingBy(
                                Grant::role,
                                Collectors.mapping(Grant::permission, Collectors.toSet())));
    }

    public Set<String> findCodes(String role) {
        return Set.copyOf(
                jdbc.sql("SELECT permission_code FROM role_permission WHERE role_name = ?")
                        .param(role)
                        .query(String.class)
                        .list());
    }

    /**
     * Khóa vai trò tới hết giao dịch, để hai thay đổi cùng vai trò chạy lần lượt. Khóa theo tên vì
     * vai trò chưa có quyền nào thì không có dòng để khóa.
     */
    public void lockRole(String role) {
        jdbc.sql("SELECT pg_advisory_xact_lock(hashtext(?))")
                .param(role)
                .query((row, index) -> role)
                .single();
    }

    public void grant(String role, String permissionCode) {
        jdbc.sql("INSERT INTO role_permission (role_name, permission_code) VALUES (?, ?)")
                .params(role, permissionCode)
                .update();
    }

    public void revoke(String role, String permissionCode) {
        jdbc.sql("DELETE FROM role_permission WHERE role_name = ? AND permission_code = ?")
                .params(role, permissionCode)
                .update();
    }

    public void revokeAll(String role) {
        jdbc.sql("DELETE FROM role_permission WHERE role_name = ?").param(role).update();
    }
}
