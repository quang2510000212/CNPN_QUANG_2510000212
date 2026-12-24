package vn.library.loan;

import java.time.Instant;
import java.time.LocalDate;

/** Lượt mượn (hợp đồng API mục 6). */
public record LoanItemResponse(
        long id,
        LoanedBook book,
        String barcode,
        LocalDate borrowedDate,
        LocalDate dueDate,
        int renewalCount,
        Instant returnedAt,
        ReturnCondition returnCondition,
        int overdueDays) {

    public record LoanedBook(long id, String title, String coverUrl) {}
}
