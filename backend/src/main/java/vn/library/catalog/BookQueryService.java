package vn.library.catalog;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import vn.library.common.ErrorResponse;
import vn.library.common.PageResponse;

/** Phần đọc sách: dựng thẻ sách và chi tiết sách bằng vài câu truy vấn theo lô, không N+1. */
@Service
class BookQueryService {

    /** Thứ tự mặc định của danh sách và export: mới thêm trước. */
    static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "createdAt", "id");

    /** Tên thuộc tính sắp xếp của hợp đồng API → cột. */
    static final Map<String, String> SORT_COLUMNS =
            Map.of(
                    "title", "b.title",
                    "publishYear", "b.publish_year",
                    "createdAt", "b.created_at",
                    "id", "b.id");

    // Sách tương tự và gợi ý dùng chung khoảng này.
    private static final int DEFAULT_SUGGESTIONS = 8;
    private static final int MAX_SUGGESTIONS = 20;
    private static final BookRepository.CopyCount NO_COPIES = new BookRepository.CopyCount(0, 0);

    private final BookRepository books;
    private final SearchText searchText;

    BookQueryService(BookRepository books, SearchText searchText) {
        this.books = books;
        this.searchText = searchText;
    }

    private BookFilter.Clause clause(BookFilter filter) {
        return filter.toClause(searchText.containsPattern(filter.q()));
    }

    PageResponse<BookCard> search(BookFilter filter, Pageable page) {
        BookFilter.Clause clause = clause(filter);
        List<Long> ids =
                books.findIds(
                        clause,
                        SqlOrder.of(page.getSort(), SORT_COLUMNS),
                        page.getPageSize(),
                        page.getOffset());
        return PageResponse.of(
                cards(ids), page.getPageNumber(), page.getPageSize(), books.count(clause));
    }

    /** Thẻ sách theo đúng thứ tự {@code ids}; mã không có trong CSDL bị bỏ qua. */
    List<BookCard> cards(List<Long> ids) {
        return details(ids).stream().map(BookDetail::toCard).toList();
    }

    /** Export (FR-19): sách khớp bộ lọc, mới nhất trước, tối đa {@code limit} dòng. */
    List<BookDetail> exportDetails(BookFilter filter, int limit) {
        return details(
                books.findIds(clause(filter), SqlOrder.of(DEFAULT_SORT, SORT_COLUMNS), limit, 0));
    }

    private List<BookDetail> details(List<Long> ids) {
        List<BookRow> rows = books.findRows(ids);
        Map<Long, BookRow> rowById = new HashMap<>();
        rows.forEach(row -> rowById.put(row.id(), row));
        Map<Long, List<Named>> authors = books.findAuthors(rowById.keySet());
        Map<Long, BookRepository.CopyCount> copies = books.countCopies(rowById.keySet());
        return ids.stream()
                .map(rowById::get)
                .filter(Objects::nonNull)
                .map(row -> toDetail(row, authors, copies))
                .toList();
    }

    /**
     * Sách tương tự (FR-16): {@code limit} mặc định 8, lớn hơn 20 thì cắt về 20, nhỏ hơn 1 là 400.
     */
    List<BookCard> similar(long id, Integer limit) {
        int count = suggestionCount(limit);
        if (books.findRow(id).isEmpty()) {
            throw CatalogErrors.notFound();
        }
        return cards(books.findSimilarIds(id, count));
    }

    /** Gợi ý cho người đang đăng nhập (FR-17); {@code limit} như {@link #similar}. */
    List<BookCard> recommendations(UUID account, Integer limit) {
        return cards(books.findRecommendedIds(account, suggestionCount(limit)));
    }

    private static int suggestionCount(Integer limit) {
        int count = limit == null ? DEFAULT_SUGGESTIONS : Math.min(limit, MAX_SUGGESTIONS);
        if (count < 1) {
            throw CatalogErrors.invalid(
                    List.of(
                            new ErrorResponse.FieldDetail(
                                    "limit", "Min", "Số sách tối thiểu là 1")));
        }
        return count;
    }

    Optional<BookDetail> detail(long id) {
        return details(List.of(id)).stream().findFirst();
    }

    private static BookDetail toDetail(
            BookRow row,
            Map<Long, List<Named>> authors,
            Map<Long, BookRepository.CopyCount> copies) {
        BookRepository.CopyCount count = copies.getOrDefault(row.id(), NO_COPIES);
        return new BookDetail(
                row.id(),
                row.isbn(),
                row.title(),
                authors.getOrDefault(row.id(), List.of()),
                row.category(),
                row.publisher(),
                row.publishYear(),
                row.coverVersion() == null
                        ? null
                        : "/api/books/" + row.id() + "/cover?v=" + row.coverVersion(),
                count.total(),
                count.available(),
                row.description(),
                row.price());
    }
}
