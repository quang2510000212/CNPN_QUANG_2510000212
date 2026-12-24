package vn.library.loan;

import vn.library.reader.ReaderRef;

/** Lượt mượn đang mở tra theo mã vạch, trước khi trả (hợp đồng API mục 6). */
public record OpenLoanItemResponse(
        LoanItemResponse item,
        long loanId,
        ReaderRef reader,
        int overdueDays,
        long estimatedLateFee) {}
