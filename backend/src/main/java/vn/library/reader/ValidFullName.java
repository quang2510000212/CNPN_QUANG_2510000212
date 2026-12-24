package vn.library.reader;

import static java.lang.annotation.ElementType.FIELD;
import static java.lang.annotation.ElementType.RECORD_COMPONENT;
import static java.lang.annotation.RetentionPolicy.RUNTIME;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.lang.annotation.Retention;
import java.lang.annotation.Target;

/** Quy tắc họ tên độc giả, dùng chung cho thủ thư (FR-21) và độc giả tự sửa (FR-23). */
@NotBlank(message = "Họ tên là bắt buộc")
@Size(max = ReaderLimits.FULL_NAME, message = "Họ tên tối đa 255 ký tự")
@Constraint(validatedBy = {})
@Target({FIELD, RECORD_COMPONENT})
@Retention(RUNTIME)
@interface ValidFullName {

    String message() default "Họ tên không hợp lệ";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
