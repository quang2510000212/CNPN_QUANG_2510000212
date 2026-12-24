package vn.library.reader;

import java.time.LocalDate;

/** Độc giả trong màn hình quản lý (FR-20): hồ sơ kèm số sách đang mượn và khoản phạt chưa đóng. */
public record ReaderDetailResponse(
        long id,
        String cardNumber,
        String fullName,
        String email,
        String phone,
        ReaderType type,
        LocalDate cardExpiryDate,
        CardStatus status,
        int openLoanCount,
        int unpaidFineCount) {

    // Chưa có bảng mượn và phạt (Sprint 3): cả hai số đếm là 0 cho tới khi có.
    private static final int NO_LOANS_YET = 0;

    static ReaderDetailResponse from(Reader reader) {
        return new ReaderDetailResponse(
                reader.getId(),
                reader.getCardNumber(),
                reader.getFullName(),
                reader.getEmail(),
                reader.getPhone(),
                reader.getType(),
                reader.getCardExpiryDate(),
                reader.getStatus(),
                NO_LOANS_YET,
                NO_LOANS_YET);
    }
}
