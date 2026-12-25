package vn.library.reservation;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import vn.library.reader.ReaderRef;

/**
 * Đặt trước (hợp đồng API mục 6). {@code queuePosition} chỉ có khi đang chờ, {@code holdUntil} chỉ
 * có khi đang giữ sách; còn lại là {@code null}.
 */
record ReservationResponse(
        long id,
        ReservedBook book,
        ReaderRef reader,
        Integer queuePosition,
        ReservationStatus status,
        LocalDate holdUntil,
        OffsetDateTime createdAt) {

    record ReservedBook(long id, String title) {}
}
