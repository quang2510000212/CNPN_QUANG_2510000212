package vn.library.catalog;

import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.data.domain.Sort;

/** Đổi {@link Sort} đã được {@code PageQuery} kiểm tra thành mệnh đề ORDER BY. */
final class SqlOrder {

    private SqlOrder() {}

    /**
     * @param columns tên thuộc tính của sort → biểu thức cột; tên lạ là lỗi lập trình.
     */
    static String of(Sort sort, Map<String, String> columns) {
        return sort.stream()
                .map(
                        order ->
                                columns.get(order.getProperty())
                                        + (order.isAscending() ? " ASC" : " DESC"))
                .collect(Collectors.joining(", "));
    }
}
