package vn.library.loan;

import java.time.LocalDate;
import java.util.List;
import vn.library.reader.CardStatus;
import vn.library.reader.ReaderType;

record EligibilityResponse(
        Profile reader,
        int openLoanCount,
        int maxBooks,
        int unpaidFineCount,
        boolean eligible,
        List<BlockReason.Response> reasons) {

    record Profile(
            long id,
            String cardNumber,
            String fullName,
            ReaderType type,
            LocalDate cardExpiryDate,
            CardStatus status) {}
}
