package vn.library.catalog;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * Dữ liệu một đầu sách (FR-12). Mọi quy tắc kiểm tra nằm ở đây: API nhận thẳng bản ghi này, import
 * dựng nó từ từng dòng rồi kiểm tra bằng cùng bộ ràng buộc.
 */
public record BookRequest(
        @NotBlank(message = "ISBN không được để trống")
                @Size(max = 20, message = "ISBN tối đa 20 ký tự")
                String isbn,
        @NotBlank(message = "Tên sách không được để trống")
                @Size(max = 500, message = "Tên sách tối đa 500 ký tự")
                String title,
        @NotEmpty(message = "Phải có ít nhất một tác giả")
                List<@NotNull(message = "Mã tác giả không được để trống") Long> authorIds,
        @NotNull(message = "Thể loại không được để trống") Long categoryId,
        @NotNull(message = "Nhà xuất bản không được để trống") Long publisherId,
        @NotNull(message = "Năm xuất bản không được để trống")
                @Min(value = 1000, message = "Năm xuất bản phải từ 1000 đến 9999")
                @Max(value = 9999, message = "Năm xuất bản phải từ 1000 đến 9999")
                Integer publishYear,
        String description,
        @NotNull(message = BookRequest.PRICE_MESSAGE) @Positive(message = BookRequest.PRICE_MESSAGE)
                Long price) {

    static final String PRICE_MESSAGE = "Giá sách phải lớn hơn 0";
}
