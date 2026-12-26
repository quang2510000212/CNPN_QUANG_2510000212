package vn.library.common;

import java.text.NumberFormat;
import java.util.Locale;

/** Số tiền VND hiển thị trong file PDF, ví dụ {@code 15.000 đ}. */
public final class Money {

    private Money() {}

    public static String format(long amount) {
        return NumberFormat.getIntegerInstance(Locale.forLanguageTag("vi-VN")).format(amount)
                + " đ";
    }
}
