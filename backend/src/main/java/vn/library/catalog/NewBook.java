package vn.library.catalog;

import java.util.List;

/**
 * Đầu sách đã qua kiểm tra, sẵn sàng ghi: mọi mã tham chiếu đã tồn tại, tác giả không trùng. Thêm
 * từng sách qua API thì {@code copies} trống.
 */
record NewBook(
        String isbn,
        String title,
        long categoryId,
        long publisherId,
        int publishYear,
        String description,
        long price,
        List<Long> authorIds,
        List<NewCopy> copies) {

    /** Bản sao ghi cùng đầu sách (import). */
    record NewCopy(String barcode, String shelfLocation) {}
}
