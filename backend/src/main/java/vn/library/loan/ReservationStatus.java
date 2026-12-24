package vn.library.loan;

/** Trạng thái đặt trước (FSD mục 4). */
enum ReservationStatus {
    WAITING,
    READY,
    FULFILLED,
    CANCELLED,
    EXPIRED
}
