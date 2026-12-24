package vn.library.reader;

import static java.lang.annotation.ElementType.FIELD;
import static java.lang.annotation.ElementType.RECORD_COMPONENT;
import static java.lang.annotation.RetentionPolicy.RUNTIME;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import jakarta.validation.constraints.Size;
import java.lang.annotation.Retention;
import java.lang.annotation.Target;

/** Quy tắc số điện thoại độc giả (không bắt buộc), dùng chung cho FR-21 và FR-23. */
@Size(max = ReaderLimits.PHONE, message = "Số điện thoại tối đa 20 ký tự")
@Constraint(validatedBy = {})
@Target({FIELD, RECORD_COMPONENT})
@Retention(RUNTIME)
@interface ValidPhone {

    String message() default "Số điện thoại không hợp lệ";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
