package vn.library.loan;

import java.util.List;
import vn.library.fine.FineResponse;

/** Trang khoản phạt của tôi, thêm tổng chưa đóng tính trên mọi trang. */
record MyFinesResponse(
        List<FineResponse> items,
        int page,
        int size,
        long totalItems,
        long totalPages,
        long totalUnpaid) {}
