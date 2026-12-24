package vn.library.common;

import java.util.List;
import java.util.function.Function;
import org.springframework.data.domain.Page;

/** Một trang dữ liệu, đúng dạng ở hợp đồng API mục 1. */
public record PageResponse<T>(List<T> items, int page, int size, long totalItems, long totalPages) {

    public static <E, T> PageResponse<T> of(Page<E> page, Function<E, T> toItem) {
        return of(
                page.map(toItem).getContent(),
                page.getNumber(),
                page.getSize(),
                page.getTotalElements());
    }

    public static <T> PageResponse<T> of(List<T> items, int page, int size, long totalItems) {
        return new PageResponse<>(items, page, size, totalItems, Math.ceilDiv(totalItems, size));
    }
}
