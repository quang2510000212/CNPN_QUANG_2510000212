package vn.library.reader;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

interface ReaderRepository extends JpaRepository<Reader, Long>, JpaSpecificationExecutor<Reader> {

    Optional<Reader> findByKeycloakUserId(UUID keycloakUserId);

    /** Khóa dòng như {@link #findByIdForUpdate}, cho độc giả tự sửa hồ sơ. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Reader r where r.keycloakUserId = :keycloakUserId")
    Optional<Reader> findByKeycloakUserIdForUpdate(UUID keycloakUserId);

    @Query("select r from Reader r where lower(r.email) = lower(:email)")
    Optional<Reader> findByEmailIgnoringCase(String email);

    /** Khóa dòng tới hết giao dịch: sửa, gia hạn, khóa thẻ chạy lần lượt, không ghi đè nhau. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Reader r where r.id = :id")
    Optional<Reader> findByIdForUpdate(long id);

    @Query(value = "SELECT nextval('reader_card_number_seq')", nativeQuery = true)
    long nextCardSequence();

    /** Trả 0 nếu hồ sơ vừa được gắn bởi yêu cầu khác. */
    @Transactional
    @Modifying
    @Query(
            value =
                    "UPDATE reader SET keycloak_user_id = :userId, updated_at = now()"
                            + " WHERE id = :readerId AND keycloak_user_id IS NULL",
            nativeQuery = true)
    int linkAccount(long readerId, UUID userId);
}
