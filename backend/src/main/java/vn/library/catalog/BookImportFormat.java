package vn.library.catalog;

import java.util.List;
import java.util.Set;

/**
 * Bố cục file Excel import sách (hợp đồng API mục 4): file mẫu và bộ đọc cùng dùng một định nghĩa.
 */
final class BookImportFormat {

    static final List<String> HEADERS =
            List.of(
                    "ISBN",
                    "Tên sách",
                    "Tác giả",
                    "Thể loại",
                    "Nhà xuất bản",
                    "Năm",
                    "Giá",
                    "Mô tả",
                    "Mã vạch",
                    "Vị trí kệ");

    static final int ISBN = 0;
    static final int TITLE = 1;
    static final int AUTHORS = 2;
    static final int CATEGORY = 3;
    static final int PUBLISHER = 4;
    static final int YEAR = 5;
    static final int PRICE = 6;
    static final int DESCRIPTION = 7;
    static final int BARCODES = 8;
    static final int SHELF = 9;

    /**
     * Cột gõ số dài như ISBN, mã vạch: định dạng Text trong file mẫu để Excel không đổi thành số.
     */
    static final Set<Integer> TEXT_COLUMNS = Set.of(ISBN, BARCODES, SHELF);

    static final String LIST_SEPARATOR = ";";
    static final long MAX_BYTES = 5L * 1024 * 1024;

    private BookImportFormat() {}
}
