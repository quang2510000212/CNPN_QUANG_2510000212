package vn.library.loan;

import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;
import vn.library.reader.CardStatus;
import vn.library.reader.ReaderType;

/**
 * Quy tắc dùng chung của FSD mục 5: "thẻ hợp lệ" (FR-25, FR-26, FR-30, FR-33) và điều kiện mượn
 * (FR-25, FR-26), đặt trước (FR-30), gia hạn (FR-33). Chỉ viết ở đây.
 */
@Component
public class BorrowRules {

    private final Clock clock;

    BorrowRules(Clock clock) {
        this.clock = clock;
    }

    /** Lý do thẻ không hợp lệ; rỗng là hợp lệ. Ngày hết hạn ghi trên thẻ vẫn còn dùng được. */
    public List<BlockReason> cardReasons(Borrower borrower) {
        List<BlockReason> reasons = new ArrayList<>();
        if (borrower.status() == CardStatus.LOCKED) {
            reasons.add(BlockReason.CARD_LOCKED);
        }
        if (borrower.cardExpiryDate().isBefore(LocalDate.now(clock))) {
            reasons.add(BlockReason.CARD_EXPIRED);
        }
        if (borrower.counts().unpaidFineCount() > 0) {
            reasons.add(BlockReason.UNPAID_FINE);
        }
        return reasons;
    }

    /** Mọi lý do không được mượn thêm {@code requested} cuốn. */
    public List<BlockReason> borrowReasons(Borrower borrower, LoanRules rules, int requested) {
        List<BlockReason> reasons = cardReasons(borrower);
        if (borrower.counts().overdueLoanCount() > 0) {
            reasons.add(BlockReason.HAS_OVERDUE_LOAN);
        }
        // long: số cuốn gửi lên không làm tràn phép cộng.
        if ((long) borrower.counts().openLoanCount() + requested > maxBooks(borrower, rules)) {
            reasons.add(BlockReason.MAX_BOOKS_REACHED);
        }
        return reasons;
    }

    /**
     * Mọi lý do không được đặt trước (FR-30). Không xét số sách tối đa: số lượng kiểm khi mượn.
     *
     * @param bookAvailable đầu sách còn bản sẵn sàng
     * @param alreadyReserved đang có đặt trước còn hiệu lực cho đầu sách này
     * @param alreadyBorrowing đang mượn một bản của đầu sách này
     */
    public List<BlockReason> reserveReasons(
            Borrower borrower,
            boolean bookAvailable,
            boolean alreadyReserved,
            boolean alreadyBorrowing) {
        List<BlockReason> reasons = cardReasons(borrower);
        if (borrower.counts().overdueLoanCount() > 0) {
            reasons.add(BlockReason.HAS_OVERDUE_LOAN);
        }
        if (bookAvailable) {
            reasons.add(BlockReason.BOOK_AVAILABLE);
        }
        if (alreadyReserved) {
            reasons.add(BlockReason.ALREADY_RESERVED);
        }
        if (alreadyBorrowing) {
            reasons.add(BlockReason.ALREADY_BORROWING);
        }
        return reasons;
    }

    /**
     * Mọi lý do không được gia hạn một lượt mượn (FR-33, FR-32). Không truy vấn: người gọi đọc độc
     * giả, quy định và hàng đợi một lần rồi hỏi cho từng lượt. Sách khác quá hạn không chặn.
     *
     * @param hasWaiting đầu sách của lượt này còn người đang chờ
     */
    public List<BlockReason> renewReasons(
            Borrower borrower, LoanItemResponse item, LoanRules rules, boolean hasWaiting) {
        List<BlockReason> reasons = cardReasons(borrower);
        if (item.returnedAt() != null) {
            reasons.add(BlockReason.ITEM_RETURNED);
        } else if (item.dueDate().isBefore(LocalDate.now(clock))) {
            reasons.add(BlockReason.ITEM_OVERDUE);
        }
        if (item.renewalCount() >= rules.maxRenewals()) {
            reasons.add(BlockReason.MAX_RENEWALS_REACHED);
        }
        // Sách đã trả thì chuyện ai đang chờ không còn liên quan tới lượt này.
        if (hasWaiting && item.returnedAt() == null) {
            reasons.add(BlockReason.BOOK_HAS_WAITING_RESERVATION);
        }
        return reasons;
    }

    public int maxBooks(Borrower borrower, LoanRules rules) {
        return borrower.type() == ReaderType.LECTURER
                ? rules.maxBooksLecturer()
                : rules.maxBooksStudent();
    }
}
