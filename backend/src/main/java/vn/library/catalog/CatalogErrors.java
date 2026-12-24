package vn.library.catalog;

import java.util.List;
import org.springframework.http.HttpStatus;
import vn.library.common.BusinessException;
import vn.library.common.ErrorResponse;
import vn.library.common.ErrorResponses;

/** Lỗi 404, 409 của phân hệ sách: một chỗ cho mã và dạng lỗi. */
final class CatalogErrors {

    private static final String CODE = "CONFLICT";

    private CatalogErrors() {}

    static BusinessException notFound() {
        return new BusinessException(
                HttpStatus.NOT_FOUND,
                "NOT_FOUND",
                ErrorResponses.forStatus(HttpStatus.NOT_FOUND).message());
    }

    /** 400 gắn lỗi vào từng trường, cùng dạng với lỗi kiểm tra dữ liệu của Spring. */
    static BusinessException invalid(List<ErrorResponse.FieldDetail> errors) {
        ErrorResponse base = ErrorResponses.forStatus(HttpStatus.BAD_REQUEST);
        return new BusinessException(HttpStatus.BAD_REQUEST, base.code(), base.message(), errors);
    }

    /** Giá trị trùng ở một trường (ràng buộc duy nhất của CSDL bị vi phạm). */
    static BusinessException duplicate(String field, String message) {
        return new BusinessException(
                HttpStatus.CONFLICT,
                CODE,
                message,
                List.of(new ErrorResponse.FieldDetail(field, "DUPLICATE", message)));
    }

    /** Không thực hiện được vì dữ liệu khác đang tham chiếu hoặc đang được dùng. */
    static BusinessException inUse(String message) {
        return new BusinessException(HttpStatus.CONFLICT, CODE, message);
    }
}
