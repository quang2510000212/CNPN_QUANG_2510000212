package vn.library.loan;

import java.util.List;
import vn.library.fine.FineResponse;

/** Kết quả một lần trả (hợp đồng API mục 6). */
public record ReturnResponse(
        List<LoanItemResponse> items, List<FineResponse> fines, long totalFine) {}
