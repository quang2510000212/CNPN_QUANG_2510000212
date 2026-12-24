package vn.library.reader;

import jakarta.validation.constraints.NotNull;

record SetCardStatusRequest(@NotNull(message = "Trạng thái là bắt buộc") CardStatus status) {}
