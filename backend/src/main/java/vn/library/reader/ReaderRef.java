package vn.library.reader;

/** Độc giả rút gọn trong phiếu mượn, lượt trả và khoản phạt (hợp đồng API mục 6, 8). */
public record ReaderRef(long id, String cardNumber, String fullName) {}
