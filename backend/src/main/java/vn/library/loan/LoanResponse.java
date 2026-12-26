package vn.library.loan;

import java.time.LocalDate;
import java.util.List;
import vn.library.reader.ReaderRef;

/** Phiếu mượn (hợp đồng API mục 6). */
record LoanResponse(
        long id,
        ReaderRef reader,
        LocalDate borrowedDate,
        String createdBy,
        LoanStatus status,
        boolean overdue,
        List<LoanItemResponse> items) {}
