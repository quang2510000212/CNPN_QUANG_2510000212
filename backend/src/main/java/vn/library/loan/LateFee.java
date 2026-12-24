package vn.library.loan;

/** Phạt trả muộn = số ngày trễ × tiền phạt mỗi ngày (FR-29). Dự kiến và thu thật dùng chung. */
public final class LateFee {

    private LateFee() {}

    public static long of(int overdueDays, long finePerDay) {
        return Math.multiplyExact((long) overdueDays, finePerDay);
    }
}
