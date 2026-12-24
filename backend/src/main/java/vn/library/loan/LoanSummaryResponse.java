package vn.library.loan;

import java.time.LocalDate;
import vn.library.reader.ReaderRef;

/** Phiếu mượn trong danh sách: số cuốn thay cho từng lượt (hợp đồng API mục 6). */
record LoanSummaryResponse(
        long id,
        ReaderRef reader,
        LocalDate borrowedDate,
        String createdBy,
        LoanStatus status,
        boolean overdue,
        int itemCount) {}
