package vn.library.fine;

import java.time.Instant;
import vn.library.reader.ReaderRef;

/** Khoản phạt (hợp đồng API mục 8). */
public record FineResponse(
        long id,
        ReaderRef reader,
        FinedBook book,
        String barcode,
        FineType type,
        long amount,
        FineStatus status,
        Instant createdAt,
        Instant paidAt,
        String paidBy) {

    public record FinedBook(long id, String title) {}
}
