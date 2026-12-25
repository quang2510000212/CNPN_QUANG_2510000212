package vn.library.reservation;

import jakarta.validation.constraints.NotNull;

record CreateReservationRequest(@NotNull(message = "Sách là bắt buộc") Long bookId) {}
