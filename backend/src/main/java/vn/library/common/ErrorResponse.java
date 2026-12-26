package vn.library.common;

import java.util.List;

/** Dạng lỗi chung của hợp đồng API, mục 1. */
public record ErrorResponse(int status, String code, String message, List<FieldDetail> errors) {

    public record FieldDetail(String field, String code, String message) {}

    public static ErrorResponse of(int status, String code, String message) {
        return new ErrorResponse(status, code, message, List.of());
    }
}
