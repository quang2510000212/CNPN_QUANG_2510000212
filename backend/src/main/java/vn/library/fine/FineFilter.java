package vn.library.fine;

/**
 * Điều kiện lọc khoản phạt; trường null hoặc trống thì không lọc.
 *
 * @param readerId chỉ khoản phạt của một độc giả (FR-32)
 * @param readerQuery tìm chứa trên tên, mã thẻ, email (FR-34)
 */
public record FineFilter(Long readerId, FineStatus status, String readerQuery) {}
