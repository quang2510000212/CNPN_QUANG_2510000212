package vn.library.catalog;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import vn.library.common.LikePattern;

/**
 * Dựng mẫu LIKE từ từ khóa. Từ khóa được chuẩn hóa bằng chính hàm {@code fold_text} của CSDL (một
 * câu {@code SELECT} hằng số, không phụ thuộc số dòng) để luôn khớp với chỉ mục, kể cả với gạch
 * dài, nháy cong, ba chấm, ø, œ, ß mà bản chuẩn hóa bằng Java từng bỏ sót. Mẫu vẫn là tham số hằng
 * nên chỉ mục GIN dùng được.
 */
@Component
class SearchText {

    private final JdbcClient jdbc;

    SearchText(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Mẫu LIKE tìm chuỗi con; trống thì khớp tất cả. Không truy vấn CSDL khi từ khóa trống. */
    String containsPattern(String keyword) {
        if (keyword == null || keyword.isBlank()) {
            return LikePattern.contains(null);
        }
        String folded =
                jdbc.sql("SELECT fold_text(:keyword)")
                        .param("keyword", keyword.strip())
                        .query(String.class)
                        .single();
        return LikePattern.contains(folded);
    }
}
