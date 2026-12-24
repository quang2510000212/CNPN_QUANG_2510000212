package vn.library.catalog;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.library.audit.AuditAction;
import vn.library.audit.AuditLogService;
import vn.library.common.PageResponse;

/** Thể loại, tác giả, nhà xuất bản (FR-11): một bộ quy tắc cho cả ba. */
@Service
class CatalogService {

    private static final String DUPLICATE_NAME = "Tên đã tồn tại";
    private static final String IN_USE = "Không xóa được: đang được sách sử dụng";

    private final CatalogRepository entries;
    private final AuditLogService auditLog;
    private final SearchText searchText;

    CatalogService(CatalogRepository entries, AuditLogService auditLog, SearchText searchText) {
        this.searchText = searchText;
        this.entries = entries;
        this.auditLog = auditLog;
    }

    PageResponse<CatalogEntryResponse> list(CatalogKind kind, String keyword, Pageable page) {
        String pattern = searchText.containsPattern(keyword);
        return PageResponse.of(
                entries.find(kind, pattern, page),
                page.getPageNumber(),
                page.getPageSize(),
                entries.count(kind, pattern));
    }

    @Transactional
    CatalogEntryResponse create(CatalogKind kind, CatalogEntryRequest request) {
        String name = request.name().strip();
        long id;
        try {
            id = entries.insert(kind, name, request.description());
        } catch (DuplicateKeyException e) {
            throw CatalogErrors.duplicate("name", DUPLICATE_NAME);
        }
        auditLog.record(AuditAction.CREATE, kind.name(), String.valueOf(id), name);
        return new CatalogEntryResponse(id, name, request.description());
    }

    @Transactional
    CatalogEntryResponse update(CatalogKind kind, long id, CatalogEntryRequest request) {
        String name = request.name().strip();
        boolean found;
        try {
            found = entries.update(kind, id, name, request.description());
        } catch (DuplicateKeyException e) {
            throw CatalogErrors.duplicate("name", DUPLICATE_NAME);
        }
        if (!found) {
            throw CatalogErrors.notFound();
        }
        auditLog.record(AuditAction.UPDATE, kind.name(), String.valueOf(id), name);
        return new CatalogEntryResponse(id, name, request.description());
    }

    @Transactional
    void delete(CatalogKind kind, long id) {
        CatalogEntryResponse entry =
                entries.findById(kind, id).orElseThrow(CatalogErrors::notFound);
        try {
            entries.delete(kind, id);
        } catch (DataIntegrityViolationException e) {
            // Khóa ngoại của sách chặn; bắt ở đây nên hai yêu cầu cùng lúc cũng ra 409, không 500.
            throw CatalogErrors.inUse(IN_USE);
        }
        auditLog.record(AuditAction.DELETE, kind.name(), String.valueOf(id), entry.name());
    }
}
