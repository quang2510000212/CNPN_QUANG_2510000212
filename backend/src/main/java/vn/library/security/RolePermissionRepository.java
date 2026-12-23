package vn.library.security;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class RolePermissionRepository {

    private final JdbcClient jdbc;

    RolePermissionRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Toàn bộ ma trận: tên vai trò và các mã quyền của nó. */
    Map<String, Set<String>> findMatrix() {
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
}
