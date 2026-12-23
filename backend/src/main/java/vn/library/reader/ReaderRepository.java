package vn.library.reader;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

interface ReaderRepository extends JpaRepository<Reader, Long> {

    Optional<Reader> findByKeycloakUserId(UUID keycloakUserId);

    @Query("select r from Reader r where lower(r.email) = lower(:email)")
    Optional<Reader> findByEmailIgnoringCase(String email);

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
