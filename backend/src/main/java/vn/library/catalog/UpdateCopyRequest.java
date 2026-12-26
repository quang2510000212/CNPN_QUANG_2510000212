package vn.library.catalog;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

record UpdateCopyRequest(
        @Size(max = 100, message = "Vị trí kệ tối đa 100 ký tự") String shelfLocation,
        @NotNull(message = "Trạng thái không được để trống") CopyStatus status) {}
