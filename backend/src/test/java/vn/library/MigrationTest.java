package vn.library;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

class MigrationTest extends IntegrationTest {

    private static final String ALL_PERMISSIONS =
            "AUDIT_VIEW BOOK_IMPORT BOOK_MANAGE BOOK_VIEW FINE_MANAGE LOAN_CREATE LOAN_RENEW_OWN"
                    + " LOAN_RETURN LOAN_VIEW_OWN READER_MANAGE READER_VIEW REPORT_VIEW"
                    + " RESERVATION_OWN ROLE_MANAGE USER_MANAGE";

    @Autowired private JdbcTemplate jdbc;

    // NFR-11, FR-07: CSDL trống phải dựng được đủ danh mục 15 quyền chỉ bằng Flyway.
    @Test
    void migrationSeedsAllPermissionsOnEmptyDatabase() {
        List<String> codes = jdbc.queryForList("SELECT code FROM permission", String.class);

        assertThat(codes).containsExactlyInAnyOrder(ALL_PERMISSIONS.split(" "));
    }

    // TC-04-05, FR-04, FR-07 (FSD mục 3): thừa hoặc thiếu một quyền mặc định là cấp sai quyền cho
    // cả vai trò.
    @ParameterizedTest
    @CsvSource({
        "ADMIN, AUDIT_VIEW BOOK_IMPORT BOOK_MANAGE BOOK_VIEW FINE_MANAGE LOAN_CREATE"
                + " LOAN_RENEW_OWN LOAN_RETURN LOAN_VIEW_OWN READER_MANAGE READER_VIEW"
                + " REPORT_VIEW RESERVATION_OWN ROLE_MANAGE USER_MANAGE",
        "LIBRARIAN, BOOK_VIEW BOOK_MANAGE BOOK_IMPORT READER_VIEW READER_MANAGE LOAN_CREATE"
                + " LOAN_RETURN FINE_MANAGE REPORT_VIEW",
        "READER, LOAN_VIEW_OWN LOAN_RENEW_OWN RESERVATION_OWN"
    })
    void defaultMatrixMatchesFsd(String role, String expected) {
        List<String> codes =
                jdbc.queryForList(
                        "SELECT permission_code FROM role_permission WHERE role_name = ?",
                        String.class,
                        role);

        assertThat(codes).containsExactlyInAnyOrder(expected.split(" "));
    }
}
