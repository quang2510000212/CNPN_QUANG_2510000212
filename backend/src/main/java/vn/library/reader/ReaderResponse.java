package vn.library.reader;

import java.time.LocalDate;

public record ReaderResponse(
        long id,
        String cardNumber,
        String fullName,
        String email,
        String phone,
        ReaderType type,
        LocalDate cardExpiryDate,
        CardStatus status) {

    static ReaderResponse from(Reader reader) {
        return new ReaderResponse(
                reader.getId(),
                reader.getCardNumber(),
                reader.getFullName(),
                reader.getEmail(),
                reader.getPhone(),
                reader.getType(),
                reader.getCardExpiryDate(),
                reader.getStatus());
    }
}
