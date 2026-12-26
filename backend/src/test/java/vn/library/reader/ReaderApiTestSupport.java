package vn.library.reader;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import java.time.LocalDate;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import vn.library.RealTokenTest;

/** Độc giả tạm trong test có email kết thúc bằng {@value #TEST_DOMAIN} và được dọn sau mỗi test. */
abstract class ReaderApiTestSupport extends RealTokenTest {

    static final String TEST_DOMAIN = "@readers.test";

    @Autowired protected JdbcTemplate jdbc;

    protected final String librarian =
            sign(claims("LIBRARIAN").claim("preferred_username", "thuthu01"));
    protected final String admin = sign(claims("ADMIN").claim("preferred_username", "admin01"));
    protected final String reader = sign(claims("READER"));

    // Cũng dọn trước: test khác dùng chung CSDL có thể đã để lại dòng.
    @BeforeEach
    @AfterEach
    void removeTemporaryReaders() {
        jdbc.update("DELETE FROM reader WHERE email LIKE ?", "%" + TEST_DOMAIN);
        jdbc.update("DELETE FROM audit_log");
    }

    /** Thẻ có sẵn trong CSDL; mã thẻ lấy từ sequence như hệ thống. */
    protected long insertReader(
            String fullName, String localPart, String type, String status, LocalDate expiry) {
        return jdbc.queryForObject(
                "INSERT INTO reader (card_number, full_name, email, type, card_expiry_date, status)"
                        + " VALUES ('DG' || lpad(nextval('reader_card_number_seq')::text, 6, '0'),"
                        + " ?, ?, ?, ?, ?) RETURNING id",
                Long.class,
                fullName,
                localPart + TEST_DOMAIN,
                type,
                expiry,
                status);
    }

    protected ResultActions getReaders(String token, String query) throws Exception {
        return mockMvc.perform(withToken(get("/api/readers" + query), token));
    }

    protected ResultActions send(MockHttpServletRequestBuilder request, String token, String body)
            throws Exception {
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        return mockMvc.perform(withToken(request, token));
    }
}
