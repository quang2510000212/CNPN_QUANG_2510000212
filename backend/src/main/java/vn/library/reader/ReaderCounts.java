package vn.library.reader;

/** Số lượt chưa trả, số lượt trong đó đã quá hạn và số khoản phạt chưa đóng của một độc giả. */
public record ReaderCounts(int openLoanCount, int overdueLoanCount, int unpaidFineCount) {}
