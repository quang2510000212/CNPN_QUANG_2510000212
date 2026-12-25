package vn.library.loan;

/** Lý do từ chối (hợp đồng API mục 9). Thứ tự khai báo là thứ tự trả về. */
public enum BlockReason {
    CARD_LOCKED("Thẻ đã bị khóa"),
    CARD_EXPIRED("Thẻ đã hết hạn"),
    UNPAID_FINE("Còn khoản phạt chưa đóng"),
    HAS_OVERDUE_LOAN("Đang giữ sách quá hạn"),
    MAX_BOOKS_REACHED("Đã đạt hoặc sẽ vượt số sách tối đa"),
    BOOK_AVAILABLE("Sách còn bản sẵn sàng, không cần đặt trước"),
    ALREADY_RESERVED("Đã đặt trước sách này"),
    ALREADY_BORROWING("Đang mượn sách này"),
    ITEM_RETURNED("Sách đã trả"),
    ITEM_OVERDUE("Sách đã quá hạn"),
    MAX_RENEWALS_REACHED("Đã hết số lần gia hạn"),
    BOOK_HAS_WAITING_RESERVATION("Có người đang chờ sách này");

    private final String message;

    BlockReason(String message) {
        this.message = message;
    }

    public String message() {
        return message;
    }

    /** Dạng trả ra trong {@code reasons} và {@code renewBlockReasons}. */
    public record Response(String code, String message) {}

    public Response toResponse() {
        return new Response(name(), message);
    }
}
