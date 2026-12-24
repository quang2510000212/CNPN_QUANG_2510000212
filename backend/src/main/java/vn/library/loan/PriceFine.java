package vn.library.loan;

import java.math.BigDecimal;
import java.math.RoundingMode;

/** Phạt hỏng, mất = giá sách × tỷ lệ, làm tròn nửa lên tới đồng (FR-29). */
final class PriceFine {

    private PriceFine() {}

    static long of(long bookPrice, BigDecimal rate) {
        return BigDecimal.valueOf(bookPrice)
                .multiply(rate)
                .setScale(0, RoundingMode.HALF_UP)
                .longValueExact();
    }
}
