package vn.library.catalog;

import java.text.Normalizer;
import java.util.Locale;
import vn.library.common.LikePattern;

/**
 * Chuẩn hóa từ khóa giống hàm {@code fold_text} của CSDL (bỏ dấu, chữ thường) để so khớp được với
 * chỉ mục. Làm ở đây thay vì trong câu truy vấn để chỉ mục vẫn dùng được khi giá trị chỉ biết lúc
 * chạy.
 */
final class SearchText {

    private SearchText() {}

    static String fold(String text) {
        return Normalizer.normalize(text, Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "")
                .replace('đ', 'd')
                .replace('Đ', 'D')
                .toLowerCase(Locale.ROOT);
    }

    /** Mẫu LIKE tìm chuỗi con; trống thì khớp tất cả. */
    static String containsPattern(String keyword) {
        return LikePattern.contains(keyword == null ? null : fold(keyword));
    }
}
