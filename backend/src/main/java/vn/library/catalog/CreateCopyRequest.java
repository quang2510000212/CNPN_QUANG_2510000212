package vn.library.catalog;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

record CreateCopyRequest(
        @NotBlank(message = "Mã vạch không được để trống")
                @Size(max = 50, message = "Mã vạch tối đa 50 ký tự")
                String barcode,
        @Size(max = 100, message = "Vị trí kệ tối đa 100 ký tự") String shelfLocation) {}
