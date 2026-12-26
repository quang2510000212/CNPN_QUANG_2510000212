package vn.library.loan;

import java.time.Clock;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.library.common.PageResponse;
import vn.library.common.TimeConfig;
import vn.library.fine.FineFilter;
import vn.library.fine.FineRepository;
import vn.library.fine.FineResponse;
import vn.library.fine.FineStatus;
import vn.library.reservation.ReservationQueue;

/**
 * Dữ liệu mượn và phạt của người đang đăng nhập (FR-32). Độc giả luôn lấy từ tài khoản, không nhận
 * từ yêu cầu; tài khoản không có hồ sơ thì rỗng (NFR-05).
 */
@Service
class MyLoanService {

    private final BorrowerQuery borrowers;
    private final BorrowRules borrowRules;
    private final LoanRulesRepository loanRules;
    private final LoanItemQuery loanItems;
    private final FineRepository fines;
    private final ReservationQueue reservations;
    private final Clock clock;

    MyLoanService(
            BorrowerQuery borrowers,
            BorrowRules borrowRules,
            LoanRulesRepository loanRules,
            LoanItemQuery loanItems,
            FineRepository fines,
            ReservationQueue reservations,
            Clock clock) {
        this.borrowers = borrowers;
        this.borrowRules = borrowRules;
        this.loanRules = loanRules;
        this.loanItems = loanItems;
        this.fines = fines;
        this.reservations = reservations;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    PageResponse<MyLoanItemResponse> loanItems(UUID account, LoanStatus status, Pageable page) {
        Optional<Long> readerId = borrowers.findIdByAccount(account);
        if (readerId.isEmpty()) {
            return PageResponse.of(List.of(), page.getPageNumber(), page.getPageSize(), 0);
        }
        // Đọc một lần cho cả trang.
        Borrower borrower = borrowers.get(readerId.get());
        LoanRules rules = loanRules.current();
        LocalDate today = LocalDate.now(clock);
        PageResponse<LoanItemResponse> found = loanItems.findByReader(readerId.get(), status, page);
        Set<Long> waited =
                reservations.booksWithWaiting(
                        found.items().stream().map(item -> item.book().id()).toList());
        return PageResponse.of(
                found.items().stream()
                        .map(
                                item ->
                                        describe(
                                                item,
                                                borrower,
                                                rules,
                                                today,
                                                waited.contains(item.book().id())))
                        .toList(),
                found.page(),
                found.size(),
                found.totalItems());
    }

    @Transactional(readOnly = true)
    MyFinesResponse fines(UUID account, FineStatus status, Pageable page) {
        // Không gọi search khi thiếu độc giả: readerId null là không lọc.
        Optional<Long> readerId = borrowers.findIdByAccount(account);
        if (readerId.isEmpty()) {
            return new MyFinesResponse(
                    List.of(), page.getPageNumber(), page.getPageSize(), 0, 0, 0);
        }
        PageResponse<FineResponse> found =
                fines.search(new FineFilter(readerId.get(), status, null), page);
        return new MyFinesResponse(
                found.items(),
                found.page(),
                found.size(),
                found.totalItems(),
                found.totalPages(),
                fines.totalUnpaid(readerId.get()));
    }

    private MyLoanItemResponse describe(
            LoanItemResponse item,
            Borrower borrower,
            LoanRules rules,
            LocalDate today,
            boolean hasWaiting) {
        List<BlockReason> reasons = borrowRules.renewReasons(borrower, item, rules, hasWaiting);
        // Đã trả thì tính tại ngày trả, khớp với overdueDays.
        LocalDate asOf =
                item.returnedAt() == null
                        ? today
                        : LocalDate.ofInstant(item.returnedAt(), TimeConfig.VIETNAM_ZONE);
        return new MyLoanItemResponse(
                item,
                ChronoUnit.DAYS.between(asOf, item.dueDate()),
                reasons.isEmpty(),
                reasons.stream().map(BlockReason::toResponse).toList());
    }
}
