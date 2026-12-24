package vn.library.user;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

// FR-08, TC-08-01: quản trị tìm, lọc và xem người dùng.
class UserSearchTest extends UserApiTestSupport {

    private String binhId;

    @BeforeEach
    void seedUsers() {
        KEYCLOAK.addUser("admin01", "admin01@example.com", "Chi", "Lê", true, "ADMIN");
        binhId =
                KEYCLOAK.addUser(
                        "thuthu01", "thuthu01@example.com", "Bình", "Trần", true, "LIBRARIAN");
        KEYCLOAK.addUser("docgia01", "docgia01@example.com", "An", "Nguyễn", true, "READER");
        // Người tự đăng ký: chỉ có vai trò gộp mặc định, nên có READER qua đó.
        KEYCLOAK.addUser("tudangky", "tudangky@example.com", "Cường", "Phạm", true);
        KEYCLOAK.addUser("bikhoa", "bikhoa@example.com", "Dũng", "Võ", false, "READER");
    }

    // Tài khoản dịch vụ của backend có trong Keycloak nhưng không phải người dùng của hệ thống.
    @Test
    void listShowsRealUsersOnlyAndCountsThemExactly() throws Exception {
        listUsers(admin, "")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalItems").value(5))
                .andExpect(
                        jsonPath("$.items[*].username")
                                .value(
                                        contains(
                                                "admin01",
                                                "bikhoa",
                                                "docgia01",
                                                "thuthu01",
                                                "tudangky")));
    }

    // FR-08: người tự đăng ký có READER qua vai trò gộp; vai trò nội bộ của Keycloak bị ẩn.
    @Test
    void selfRegisteredUserCountsAsReaderAndInternalRolesAreHidden() throws Exception {
        listUsers(admin, "?q=tudangky")
                .andExpect(jsonPath("$.items[0].roles").value(contains("READER")));
        listUsers(admin, "?q=thuthu01")
                .andExpect(jsonPath("$.items[0].roles").value(contains("LIBRARIAN")));
    }

    // Lọc READER không được sót người tự đăng ký (kiến trúc mục 8).
    @Test
    void readerFilterIncludesSelfRegisteredUsers() throws Exception {
        listUsers(admin, "?role=READER")
                .andExpect(jsonPath("$.totalItems").value(3))
                .andExpect(
                        jsonPath("$.items[*].username")
                                .value(containsInAnyOrder("bikhoa", "docgia01", "tudangky")));
        listUsers(admin, "?role=LIBRARIAN")
                .andExpect(jsonPath("$.items[*].username").value(contains("thuthu01")));
    }

    // FR-08: từ khóa, vai trò và trạng thái kết hợp được với nhau.
    @Test
    void keywordRoleAndEnabledCombine() throws Exception {
        listUsers(admin, "?role=READER&enabled=true")
                .andExpect(jsonPath("$.items[*].username").value(contains("docgia01", "tudangky")));
        listUsers(admin, "?role=READER&enabled=false")
                .andExpect(jsonPath("$.items[*].username").value(contains("bikhoa")));
        listUsers(admin, "?role=READER&enabled=true&q=GIA")
                .andExpect(jsonPath("$.totalItems").value(1))
                .andExpect(jsonPath("$.items[0].username").value("docgia01"));
        listUsers(admin, "?enabled=false&q=thuthu").andExpect(jsonPath("$.totalItems").value(0));
    }

    @Test
    void keywordFindsPartsOfNameOrEmailIgnoringCase() throws Exception {
        listUsers(admin, "?q=NGUYỄN")
                .andExpect(jsonPath("$.items[*].username").value(contains("docgia01")));
        listUsers(admin, "?q=example.com").andExpect(jsonPath("$.totalItems").value(5));
        listUsers(admin, "?q=khongco").andExpect(jsonPath("$.totalItems").value(0));
    }

    // Ký tự đặc biệt trong từ khóa phải được mã hóa khi gọi Keycloak, không làm hỏng địa chỉ.
    @Test
    void keywordWithReservedCharactersIsEncoded() throws Exception {
        KEYCLOAK.addUser("a+b&c%d", "ky.tu@example.com", "Ký", "Tự", true, "READER");

        send(get("/api/users").param("q", "a+b&c%d"), admin, null)
                .andExpect(jsonPath("$.totalItems").value(1))
                .andExpect(jsonPath("$.items[0].username").value("a+b&c%d"));
    }

    // totalItems là tổng của cả bộ lọc dù chỉ trả một trang, ở cả hai cách lọc.
    @Test
    void paginationReportsTheTotalOfTheWholeResult() throws Exception {
        listUsers(admin, "?size=2&page=1")
                .andExpect(jsonPath("$.totalItems").value(5))
                .andExpect(jsonPath("$.totalPages").value(3))
                .andExpect(jsonPath("$.items[*].username").value(contains("docgia01", "thuthu01")));
        listUsers(admin, "?role=READER&size=2&page=1")
                .andExpect(jsonPath("$.totalItems").value(3))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.items[*].username").value(contains("tudangky")));
        listUsers(admin, "?page=-1").andExpect(status().isBadRequest());
        listUsers(admin, "?size=0").andExpect(status().isBadRequest());
    }

    @Test
    void unknownOrInvalidRoleFilterGivesAnEmptyResult() throws Exception {
        listUsers(admin, "?role=NOPE").andExpect(jsonPath("$.totalItems").value(0));
        listUsers(admin, "?role=offline_access").andExpect(jsonPath("$.totalItems").value(0));
    }

    @Test
    void detailShowsTheUserWithApplicationRolesAndCreationTime() throws Exception {
        getUser(admin, binhId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(binhId))
                .andExpect(jsonPath("$.username").value("thuthu01"))
                .andExpect(jsonPath("$.email").value("thuthu01@example.com"))
                .andExpect(jsonPath("$.firstName").value("Bình"))
                .andExpect(jsonPath("$.lastName").value("Trần"))
                .andExpect(jsonPath("$.enabled").value(true))
                .andExpect(jsonPath("$.roles").value(contains("LIBRARIAN")))
                .andExpect(jsonPath("$.createdAt").value(org.hamcrest.Matchers.endsWith("+07:00")));
    }

    // Id sai dạng, không có, hoặc là tài khoản dịch vụ: 404, không phải 500.
    @Test
    void malformedUnknownAndServiceAccountIdsAreNotFound() throws Exception {
        String serviceAccount =
                (String) KEYCLOAK.userNamed("service-account-library-backend").get("id");

        getUser(admin, "khong-phai-uuid").andExpect(status().isNotFound());
        getUser(admin, "00000000-0000-0000-0000-000000000000").andExpect(status().isNotFound());
        getUser(admin, serviceAccount)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }

    // Quyền theo mã quyền: thủ thư không có USER_MANAGE nên không xem được.
    @Test
    void librarianCannotListUsers() throws Exception {
        listUsers(tokenOf(java.util.UUID.randomUUID().toString(), "thuthu01", "LIBRARIAN"), "")
                .andExpect(status().isForbidden());
    }
}
