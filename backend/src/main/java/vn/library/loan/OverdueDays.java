package vn.library.loan;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import vn.library.common.TimeConfig;

/**
 * Số ngày trễ: ngày trả trừ hạn trả, tối thiểu 0 (ERD mục 4). Một chỗ tính cho hiển thị và phạt.
 */
public final class OverdueDays {

    private OverdueDays() {}

    public static int between(LocalDate dueDate, LocalDate returnedOn) {
        return (int) Math.max(0, ChronoUnit.DAYS.between(dueDate, returnedOn));
    }

    /** Lượt chưa trả thì tính tới hôm nay; đã trả thì theo ngày trả ở giờ Việt Nam. */
    static int of(LocalDate dueDate, Instant returnedAt, LocalDate today) {
        return between(
                dueDate,
                returnedAt == null
                        ? today
                        : LocalDate.ofInstant(returnedAt, TimeConfig.VIETNAM_ZONE));
    }
}
