package vn.library.user;

import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Danh mục quyền, chỉ đổi bằng migration. */
@Repository
class PermissionRepository {

    private final JdbcClient jdbc;

    PermissionRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    List<PermissionResponse> findAll() {
        return jdbc.sql("SELECT code, name, module FROM permission ORDER BY module, code")
                .query(PermissionResponse.class)
                .list();
    }
}
