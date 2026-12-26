package vn.library.reservation;

/** Trạng thái đặt trước (FSD mục 4). */
enum ReservationStatus {
    WAITING,
    READY,
    FULFILLED,
    CANCELLED,
    EXPIRED
}
