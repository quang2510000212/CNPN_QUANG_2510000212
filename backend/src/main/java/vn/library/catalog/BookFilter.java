package vn.library.catalog;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Bộ lọc sách của danh sách (FR-15) và export (FR-19): một định nghĩa, một chỗ dựng mệnh đề WHERE.
 * Trùng tên tham số với hợp đồng API nên Spring gán thẳng từ query string.
 *
 * @param q tên, tác giả hoặc ISBN, không phân biệt hoa thường và dấu
 * @param available {@code true} thì chỉ sách còn bản sao sẵn sàng; {@code false}, {@code null} thì
 *     không lọc
 */
record BookFilter(
        String q,
        Long categoryId,
        Long authorId,
        Long publisherId,
        Integer yearFrom,
        Integer yearTo,
        Boolean available) {

    /** Mệnh đề WHERE (đã gồm chữ WHERE nếu có điều kiện) và giá trị của các tham số có tên. */
    record Clause(String where, Map<String, Object> params) {}

    /**
     * @param searchPattern mẫu LIKE đã dựng từ {@link #q()} bởi {@link SearchText}; không dùng khi
     *     {@code q} trống
     */
    Clause toClause(String searchPattern) {
        List<String> conditions = new ArrayList<>();
        Map<String, Object> params = new HashMap<>();
        if (q != null && !q.isBlank()) {
            // Mỗi nhánh dùng đúng một chỉ mục GIN; UNION giữ được cả ba chỉ mục thay vì ép quét
            // toàn bảng như điều kiện OR có truy vấn con.
            conditions.add(
                    "b.id IN (SELECT id FROM book WHERE fold_text(title) LIKE :q ESCAPE '\\'"
                            + " UNION SELECT id FROM book WHERE fold_text(isbn) LIKE :q ESCAPE '\\'"
                            + " UNION SELECT ba.book_id FROM book_author ba"
                            + " JOIN author a ON a.id = ba.author_id"
                            + " WHERE fold_text(a.name) LIKE :q ESCAPE '\\')");
            params.put("q", searchPattern);
        }
        if (categoryId != null) {
            conditions.add("b.category_id = :categoryId");
            params.put("categoryId", categoryId);
        }
        if (publisherId != null) {
            conditions.add("b.publisher_id = :publisherId");
            params.put("publisherId", publisherId);
        }
        if (authorId != null) {
            conditions.add(
                    "EXISTS (SELECT 1 FROM book_author x"
                            + " WHERE x.book_id = b.id AND x.author_id = :authorId)");
            params.put("authorId", authorId);
        }
        if (yearFrom != null) {
            conditions.add("b.publish_year >= :yearFrom");
            params.put("yearFrom", yearFrom);
        }
        if (yearTo != null) {
            conditions.add("b.publish_year <= :yearTo");
            params.put("yearTo", yearTo);
        }
        if (Boolean.TRUE.equals(available)) {
            conditions.add(
                    "EXISTS (SELECT 1 FROM book_copy c"
                            + " WHERE c.book_id = b.id AND c.status = 'AVAILABLE')");
        }
        String where = conditions.isEmpty() ? "" : " WHERE " + String.join(" AND ", conditions);
        return new Clause(where, params);
    }
}
