package vn.library.reader;

import java.time.Clock;
import java.time.LocalDate;
import java.util.Optional;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

/**
 * Tìm, gắn hoặc tạo hồ sơ độc giả của người đang đăng nhập (FR-03, CH-07).
 *
 * <p>Cố ý không bọc trong một giao dịch: mỗi lệnh tự commit, ràng buộc duy nhất của CSDL chặn hai
 * yêu cầu đồng thời, và yêu cầu thua đọc lại được kết quả của yêu cầu thắng.
 */
@Service
public class ReaderProfileService {

    private final ReaderRepository readers;
    private final Clock clock;

    ReaderProfileService(ReaderRepository readers, Clock clock) {
        this.readers = readers;
        this.clock = clock;
    }

    public ReaderLookup resolveProfile(AccountIdentity account) {
        try {
            return findLinkOrCreate(account);
        } catch (DataIntegrityViolationException conflict) {
            return findLinkOrCreate(account);
        }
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
