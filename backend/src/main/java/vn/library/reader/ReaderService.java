package vn.library.reader;

import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.library.common.BusinessException;
import vn.library.common.LikePattern;
import vn.library.common.PageResponse;

/** Tra cứu và quản lý thẻ độc giả (FR-20, FR-21). */
@Service
class ReaderService {

    static final Set<String> SORTABLE_FIELDS = Set.of("cardNumber", "fullName", "cardExpiryDate");

    private static final char LIKE_ESCAPE = '\\';

    private final ReaderRepository readers;

    ReaderService(ReaderRepository readers) {
        this.readers = readers;
    }

    @Transactional(readOnly = true)
    PageResponse<ReaderDetailResponse> search(
            String keyword, ReaderType type, CardStatus status, Pageable pageable) {
        Page<Reader> page = readers.findAll(matching(keyword, type, status), pageable);
        return PageResponse.of(page, ReaderDetailResponse::from);
    }

    @Transactional(readOnly = true)
    ReaderDetailResponse get(long id) {
        return ReaderDetailResponse.from(readers.findById(id).orElseThrow(ReaderService::notFound));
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
