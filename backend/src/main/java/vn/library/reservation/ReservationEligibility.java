package vn.library.reservation;

import java.util.List;
import vn.library.loan.BlockReason;

/** Có đặt trước được đầu sách này không, và đặt trước đang có (FR-30). */
record ReservationEligibility(
        boolean eligible,
        List<BlockReason.Response> reasons,
        ReservationResponse activeReservation) {}
