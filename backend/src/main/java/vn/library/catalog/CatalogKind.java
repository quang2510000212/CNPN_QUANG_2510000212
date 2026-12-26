package vn.library.catalog;

/**
 * Ba danh mục có cùng cấu trúc và cùng quy tắc (FR-11), chỉ khác bảng. Tên bảng là hằng số của mã
 * nguồn, không bao giờ lấy từ yêu cầu.
 */
enum CatalogKind {
    CATEGORY("category"),
    AUTHOR("author"),
    PUBLISHER("publisher");

    private final String table;

    CatalogKind(String table) {
        this.table = table;
    }

    String table() {
        return table;
    }
}
