package vn.library.loan;

import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.library.common.BusinessException;
import vn.library.reader.CardStatus;
import vn.library.reader.ReaderCountQuery;
import vn.library.reader.ReaderType;

/** Đọc và khóa độc giả cho nghiệp vụ mượn trả. */
@Repository
public class BorrowerQuery {

    private final JdbcClient jdbc;
    private final ReaderCountQuery counts;

    BorrowerQuery(JdbcClient jdbc, ReaderCountQuery counts) {
        this.jdbc = jdbc;
        this.counts = counts;
    }

    public static BusinessException notFound() {
        return new BusinessException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy độc giả");
    }

    /** Mã thẻ không phân biệt hoa thường, bỏ khoảng trắng hai đầu. */
    public Optional<Long> findIdByCardNumber(String cardNumber) {
        return jdbc.sql("SELECT id FROM reader WHERE card_number = ?")
                .param(cardNumber.strip().toUpperCase(Locale.ROOT))
                .query(Long.class)
                .optional();
    }

    /** Hồ sơ độc giả của một tài khoản; tài khoản không có hồ sơ thì rỗng. */
    public Optional<Long> findIdByAccount(UUID keycloakUserId) {
        return jdbc.sql("SELECT id FROM reader WHERE keycloak_user_id = ?")
                .param(keycloakUserId)
                .query(Long.class)
                .optional();
    }

    /**
     * Khóa độc giả tới hết giao dịch (khóa đầu tiên, NFR-10). Gọi {@link #get} sau đó để đọc trạng
     * thái mới nhất: phải là câu lệnh riêng mới thấy được thay đổi vừa commit.
     *
     * <p>{@code NO KEY}: giao dịch đang giữ đầu sách vẫn ghi được đặt trước, thông báo cho độc giả
     * này (khóa ngoại cần {@code FOR KEY SHARE}), nếu không hai bên chờ nhau.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public void lock(long readerId) {
        jdbc.sql("SELECT id FROM reader WHERE id = ? FOR NO KEY UPDATE")
                .param(readerId)
                .query(Long.class)
                .single();
    }

    public Borrower get(long readerId) {
        return jdbc.sql(
                        "SELECT card_number, full_name, type, card_expiry_date, status"
                                + " FROM reader WHERE id = ?")
                .param(readerId)
                .query(
                        (rs, row) ->
                                new Borrower(
                                        readerId,
                                        rs.getString("card_number"),
                                        rs.getString("full_name"),
                                        ReaderType.valueOf(rs.getString("type")),
                                        rs.getObject("card_expiry_date", LocalDate.class),
                                        CardStatus.valueOf(rs.getString("status")),
                                        counts.findByReaderIds(List.of(readerId)).get(readerId)))
                .single();
    }
}
