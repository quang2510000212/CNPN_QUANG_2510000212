package vn.library.loan;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import java.util.List;

/** Lượt mượn của tôi: lượt mượn thêm số ngày còn lại và khả năng gia hạn. */
record MyLoanItemResponse(
        @JsonUnwrapped LoanItemResponse item,
        long daysRemaining,
        boolean renewable,
        List<BlockReason.Response> renewBlockReasons) {}
