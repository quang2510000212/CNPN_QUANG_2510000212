package vn.library.loan;

import java.time.LocalDate;
import vn.library.reader.CardStatus;
import vn.library.reader.ReaderCounts;
import vn.library.reader.ReaderType;

/** Độc giả cùng những gì cần để xét mượn, gia hạn. */
public record Borrower(
        long id,
        String cardNumber,
        String fullName,
        ReaderType type,
        LocalDate cardExpiryDate,
        CardStatus status,
        ReaderCounts counts) {}
