package vn.library.catalog;

/** Bản sao đã khóa cho mượn hoặc trả, kèm giá sách để tính phạt (FR-26, FR-29). */
public record CirculationCopy(
        long id,
        long bookId,
        String bookTitle,
        long bookPrice,
        String barcode,
        CopyStatus status) {}
