package vn.library.reader;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.LocalDate;
import java.util.UUID;

/** Hồ sơ độc giả và thẻ. */
@Entity
public class Reader {

    private static final int CARD_VALID_YEARS = 1;
    private static final int FULL_NAME_MAX_LENGTH = 255;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "keycloak_user_id")
    private UUID keycloakUserId;

    @Column(name = "card_number")
    private String cardNumber;

    @Column(name = "full_name")
    private String fullName;

    private String email;
    private String phone;

    @Enumerated(EnumType.STRING)
    private ReaderType type;

    @Column(name = "card_expiry_date")
    private LocalDate cardExpiryDate;

    @Enumerated(EnumType.STRING)
    private CardStatus status;

    protected Reader() {}

    /** Thẻ cấp tự động khi độc giả đăng nhập lần đầu (FR-03). */
    static Reader selfRegistered(
            UUID keycloakUserId,
            long cardSequence,
            String fullName,
            String email,
            LocalDate today) {
        Reader reader = new Reader();
        reader.keycloakUserId = keycloakUserId;
        reader.cardNumber = "DG%06d".formatted(cardSequence);
        // Keycloak cho họ và tên mỗi phần 255 ký tự, ghép lại có thể dài hơn cột.
        reader.fullName = fullName.substring(0, Math.min(fullName.length(), FULL_NAME_MAX_LENGTH));
        reader.email = email;
        reader.type = ReaderType.STUDENT;
        reader.cardExpiryDate = today.plusYears(CARD_VALID_YEARS);
        reader.status = CardStatus.ACTIVE;
        return reader;
    }

    public Long getId() {
        return id;
    }

    public UUID getKeycloakUserId() {
        return keycloakUserId;
    }

    public String getCardNumber() {
        return cardNumber;
    }

    public String getFullName() {
        return fullName;
    }

    public String getEmail() {
        return email;
    }

    public String getPhone() {
        return phone;
    }

    public ReaderType getType() {
        return type;
    }

    public LocalDate getCardExpiryDate() {
        return cardExpiryDate;
    }

    public CardStatus getStatus() {
        return status;
    }
}
