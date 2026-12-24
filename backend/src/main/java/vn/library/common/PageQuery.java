package vn.library.common;

import java.util.List;
import java.util.Set;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;

/** Đọc {@code page}, {@code size}, {@code sort} theo hợp đồng API mục 1. */
public final class PageQuery {

    private static final int DEFAULT_SIZE = 20;
    private static final int MAX_SIZE = 100;

    private PageQuery() {}

    /**
     * @param sort dạng {@code field,asc}; null thì dùng {@code defaultSort}
     * @param sortableFields tên trường được phép, trùng tên thuộc tính của entity. Luôn thêm {@code
     *     id} ở cuối để dòng bằng nhau không nhảy trang.
     */
    public static Pageable of(
            Integer page,
            Integer size,
            String sort,
            Set<String> sortableFields,
            String defaultSort) {
        return unsorted(page, size)
                .withSort(parseSort(sort == null ? defaultSort : sort, sortableFields));
    }

    /** Dùng cho danh sách có thứ tự cố định. */
    public static PageRequest unsorted(Integer page, Integer size) {
        int pageNumber = page == null ? 0 : page;
        int pageSize = Math.min(size == null ? DEFAULT_SIZE : size, MAX_SIZE);
        if (pageSize < 1) {
            throw invalid("size", "Số dòng mỗi trang phải từ 1");
        }
        // Vị trí dòng đầu tiên phải vừa kiểu int của JPA.
        if (pageNumber < 0 || pageNumber > Integer.MAX_VALUE / pageSize) {
            throw invalid("page", "Số trang không hợp lệ");
        }
        return PageRequest.of(pageNumber, pageSize);
    }

    private static Sort parseSort(String sort, Set<String> sortableFields) {
        String[] parts = sort.split(",", -1);
        if (parts.length != 2
                || !sortableFields.contains(parts[0])
                || !(parts[1].equals("asc") || parts[1].equals("desc"))) {
            throw invalid("sort", "Kiểu sắp xếp không được hỗ trợ");
        }
        Sort.Direction direction = Sort.Direction.fromString(parts[1]);
        return Sort.by(direction, parts[0]).and(Sort.by(direction, "id"));
    }

    private static BusinessException invalid(String field, String message) {
        ErrorResponse base = ErrorResponses.forStatus(HttpStatus.BAD_REQUEST);
        return new BusinessException(
                HttpStatus.BAD_REQUEST,
                base.code(),
                base.message(),
                List.of(new ErrorResponse.FieldDetail(field, "Invalid", message)));
    }
}
