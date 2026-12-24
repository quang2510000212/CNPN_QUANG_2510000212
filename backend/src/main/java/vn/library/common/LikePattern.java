package vn.library.common;

/** Mẫu LIKE tìm chuỗi con. Câu truy vấn phải khai {@code escape '\'}. */
public final class LikePattern {

    private LikePattern() {}

    /** Ký tự {@code %}, {@code _} người dùng gõ được tìm đúng nguyên văn. Trống thì khớp tất cả. */
    public static String contains(String keyword) {
        if (keyword == null || keyword.isBlank()) {
            return "%";
        }
        String literal =
                keyword.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
        return "%" + literal + "%";
    }
}
