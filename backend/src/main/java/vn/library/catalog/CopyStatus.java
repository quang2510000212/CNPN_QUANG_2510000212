package vn.library.catalog;

/** Trạng thái bản sao, đúng giá trị CHECK của bảng (FSD mục 4). */
public enum CopyStatus {
    AVAILABLE,
    BORROWED,
    RESERVED,
    DAMAGED,
    LOST;

    /** Hai trạng thái do mượn và đặt trước quyết định, không đổi tay (FR-14). */
    boolean isHeldByLoanOrReservation() {
        return this == BORROWED || this == RESERVED;
    }
}
