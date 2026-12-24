package vn.library.user;

import jakarta.validation.constraints.NotNull;

record SetEnabledRequest(@NotNull(message = "Trạng thái là bắt buộc") Boolean enabled) {}
