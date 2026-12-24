package vn.library.reader;

import java.time.Clock;
import java.time.LocalDate;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.library.audit.AuditAction;
import vn.library.audit.AuditLogService;

/**
 * Tìm, gắn hoặc tạo hồ sơ độc giả của người đang đăng nhập (FR-03, CH-07).
 *
 * <p>Cố ý không bọc trong một giao dịch: mỗi lệnh tự commit, ràng buộc duy nhất của CSDL chặn hai
 * yêu cầu đồng thời, và yêu cầu thua đọc lại được kết quả của yêu cầu thắng. Riêng sửa hồ sơ
 * (FR-23) chạy trong một giao dịch có khóa dòng.
 */
@Service
public class ReaderProfileService {

    private final ReaderRepository readers;
    private final AuditLogService auditLog;
    private final Clock clock;

    ReaderProfileService(ReaderRepository readers, AuditLogService auditLog, Clock clock) {
        this.readers = readers;
        this.auditLog = auditLog;
        this.clock = clock;
    }

    public ReaderLookup resolveProfile(AccountIdentity account) {
        try {
            return findLinkOrCreate(account);
        } catch (DataIntegrityViolationException conflict) {
            return findLinkOrCreate(account);
        }
    }

    /**
     * Chỉ đổi họ tên, điện thoại. Khóa dòng trước khi đọc để không ghi đè email, trạng thái thẻ mà
     * thủ thư vừa sửa. Tên tài khoản ở Keycloak không đổi theo.
     */
    @Transactional
    ReaderResponse updateContact(UUID userId, UpdateProfileRequest request) {
        Reader reader =
                readers.findByKeycloakUserIdForUpdate(userId).orElseThrow(ReaderService::notFound);
        String fullName = request.fullName().strip();
        String phone =
                request.phone() == null || request.phone().isBlank()
                        ? null
                        : request.phone().strip();
        if (!fullName.equals(reader.getFullName()) || !Objects.equals(phone, reader.getPhone())) {
            reader.updateContact(fullName, phone);
            readers.saveAndFlush(reader);
            auditLog.record(
                    AuditAction.UPDATE, "READER", reader.getCardNumber(), "Độc giả tự sửa hồ sơ");
        }
        return ReaderResponse.from(reader);
    }

    private ReaderLookup findLinkOrCreate(AccountIdentity account) {
        Optional<Reader> own = readers.findByKeycloakUserId(account.userId());
        if (own.isPresent()) {
            return ReaderLookup.of(own.get());
        }
        // Hồ sơ bắt buộc có email.
        if (!account.isReader() || account.email() == null) {
            return ReaderLookup.none();
        }
        return readers.findByEmailIgnoringCase(account.email())
                .map(existing -> claim(existing, account))
                .orElseGet(() -> create(account));
    }

    private ReaderLookup claim(Reader existing, AccountIdentity account) {
        // Một yêu cầu khác của chính người này vừa tạo hoặc gắn xong.
        if (account.userId().equals(existing.getKeycloakUserId())) {
            return ReaderLookup.of(existing);
        }
        if (existing.getKeycloakUserId() != null || !account.emailVerified()) {
            return ReaderLookup.emailInUse();
        }
        readers.linkAccount(existing.getId(), account.userId());
        Reader current = readers.findById(existing.getId()).orElseThrow();
        return account.userId().equals(current.getKeycloakUserId())
                ? ReaderLookup.of(current)
                : ReaderLookup.emailInUse();
    }

    private ReaderLookup create(AccountIdentity account) {
        Reader reader =
                Reader.selfRegistered(
                        account.userId(),
                        readers.nextCardSequence(),
                        account.fullName(),
                        account.email(),
                        LocalDate.now(clock));
        return ReaderLookup.of(readers.saveAndFlush(reader));
    }
}
