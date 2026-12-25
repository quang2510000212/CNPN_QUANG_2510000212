package vn.library.reader;

import jakarta.persistence.criteria.Predicate;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.library.audit.AuditAction;
import vn.library.audit.AuditLogService;
import vn.library.common.BusinessException;
import vn.library.common.ErrorResponse;
import vn.library.common.LikePattern;
import vn.library.common.PageResponse;

/** Tra cứu và quản lý thẻ độc giả (FR-20, FR-21). */
@Service
class ReaderService {

    static final Set<String> SORTABLE_FIELDS = Set.of("cardNumber", "fullName", "cardExpiryDate");

    private static final char LIKE_ESCAPE = '\\';

    private static final String ENTITY = "READER";
    // Tên chỉ mục duy nhất của email, ở migration V2.
    private static final String EMAIL_INDEX = "reader_email_lower_key";

    private final ReaderRepository readers;
    private final ReaderCountQuery counts;
    private final AuditLogService auditLog;
    private final Clock clock;

    ReaderService(
            ReaderRepository readers,
            ReaderCountQuery counts,
            AuditLogService auditLog,
            Clock clock) {
        this.readers = readers;
        this.counts = counts;
        this.auditLog = auditLog;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public PageResponse<ReaderDetailResponse> search(
            String keyword, ReaderType type, CardStatus status, Pageable pageable) {
        Page<Reader> page = readers.findAll(matching(keyword, type, status), pageable);
        Map<Long, ReaderCounts> byReader =
                counts.findByReaderIds(page.map(Reader::getId).getContent());
        return PageResponse.of(
                page, reader -> ReaderDetailResponse.from(reader, byReader.get(reader.getId())));
    }

    /** Mọi độc giả khớp bộ lọc của danh sách, theo mã thẻ, không phân trang (FR-22). */
    @Transactional(readOnly = true)
    public List<ReaderDetailResponse> findAllMatching(
            String keyword, ReaderType type, CardStatus status) {
        List<Reader> found =
                readers.findAll(matching(keyword, type, status), Sort.by("cardNumber"));
        Map<Long, ReaderCounts> byReader =
                counts.findByReaderIds(found.stream().map(Reader::getId).toList());
        return found.stream()
                .map(reader -> ReaderDetailResponse.from(reader, byReader.get(reader.getId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public ReaderDetailResponse get(long id) {
        return detail(readers.findById(id).orElseThrow(ReaderService::notFound));
    }

    @Transactional
    public ReaderDetailResponse create(CreateReaderRequest request) {
        LocalDate today = LocalDate.now(clock);
        if (request.cardExpiryDate().isBefore(today)) {
            throw invalid("cardExpiryDate", "Hạn thẻ không được ở quá khứ");
        }
        String email = request.email().strip();
        rejectEmailOfAnotherReader(email, null);
        Reader reader =
                Reader.issuedByLibrarian(
                        readers.nextCardSequence(),
                        request.fullName().strip(),
                        email,
                        blankToNull(request.phone()),
                        request.type(),
                        request.cardExpiryDate());
        save(reader);
        auditLog.record(
                AuditAction.CREATE,
                ENTITY,
                reader.getCardNumber(),
                "Lập thẻ cho " + reader.getFullName());
        return detail(reader);
    }

    @Transactional
    public ReaderDetailResponse update(long id, UpdateReaderRequest request) {
        Reader reader = readers.findByIdForUpdate(id).orElseThrow(ReaderService::notFound);
        String email = request.email().strip();
        rejectEmailOfAnotherReader(email, id);
        reader.updateDetails(
                request.fullName().strip(), email, blankToNull(request.phone()), request.type());
        save(reader);
        auditLog.record(
                AuditAction.UPDATE, ENTITY, reader.getCardNumber(), "Sửa thông tin độc giả");
        return detail(reader);
    }

    /** Thẻ còn hạn thì cộng từ hạn cũ, đã hết hạn thì cộng từ hôm nay (hợp đồng API mục 5). */
    @Transactional
    public ReaderDetailResponse extendCard(long id, int months) {
        Reader reader = readers.findByIdForUpdate(id).orElseThrow(ReaderService::notFound);
        LocalDate today = LocalDate.now(clock);
        LocalDate expiry = reader.getCardExpiryDate();
        LocalDate base = expiry.isBefore(today) ? today : expiry;
        reader.setCardExpiryDate(base.plusMonths(months));
        readers.saveAndFlush(reader);
        auditLog.record(
                AuditAction.UPDATE,
                ENTITY,
                reader.getCardNumber(),
                "Gia hạn thẻ " + months + " tháng, hạn mới " + reader.getCardExpiryDate());
        return detail(reader);
    }

    @Transactional
    public ReaderDetailResponse setStatus(long id, CardStatus status) {
        Reader reader = readers.findByIdForUpdate(id).orElseThrow(ReaderService::notFound);
        if (reader.getStatus() != status) {
            reader.setStatus(status);
            readers.saveAndFlush(reader);
            auditLog.record(
                    AuditAction.UPDATE,
                    ENTITY,
                    reader.getCardNumber(),
                    status == CardStatus.LOCKED ? "Khóa thẻ" : "Mở khóa thẻ");
        }
        return detail(reader);
    }

    private ReaderDetailResponse detail(Reader reader) {
        Long id = reader.getId();
        return ReaderDetailResponse.from(reader, counts.findByReaderIds(List.of(id)).get(id));
    }

    private void rejectEmailOfAnotherReader(String email, Long selfId) {
        readers.findByEmailIgnoringCase(email)
                .filter(other -> !other.getId().equals(selfId))
                .ifPresent(
                        other -> {
                            throw emailTaken();
                        });
    }

    // Hai yêu cầu cùng email đều qua được bước kiểm trên; chỉ mục duy nhất giữ lại một.
    private void save(Reader reader) {
        try {
            readers.saveAndFlush(reader);
        } catch (DataIntegrityViolationException e) {
            if (e.getMessage() != null && e.getMessage().contains(EMAIL_INDEX)) {
                throw emailTaken();
            }
            throw e;
        }
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    private static BusinessException emailTaken() {
        String message = "Email đã được sử dụng";
        return new BusinessException(
                HttpStatus.CONFLICT,
                "CONFLICT",
                message,
                List.of(new ErrorResponse.FieldDetail("email", "DUPLICATE", message)));
    }

    private static BusinessException invalid(String field, String message) {
        return new BusinessException(
                HttpStatus.BAD_REQUEST,
                "VALIDATION_ERROR",
                "Dữ liệu không hợp lệ",
                List.of(new ErrorResponse.FieldDetail(field, "Invalid", message)));
    }

    private static Specification<Reader> matching(
            String keyword, ReaderType type, CardStatus status) {
        return (reader, query, cb) -> {
            List<Predicate> conditions = new ArrayList<>();
            if (keyword != null && !keyword.isBlank()) {
                var pattern = cb.lower(cb.literal(LikePattern.contains(keyword)));
                conditions.add(
                        cb.or(
                                cb.like(cb.lower(reader.get("cardNumber")), pattern, LIKE_ESCAPE),
                                cb.like(cb.lower(reader.get("fullName")), pattern, LIKE_ESCAPE),
                                cb.like(cb.lower(reader.get("email")), pattern, LIKE_ESCAPE)));
            }
            if (type != null) {
                conditions.add(cb.equal(reader.get("type"), type));
            }
            if (status != null) {
                conditions.add(cb.equal(reader.get("status"), status));
            }
            return cb.and(conditions.toArray(Predicate[]::new));
        };
    }

    static BusinessException notFound() {
        return new BusinessException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy độc giả");
    }
}
