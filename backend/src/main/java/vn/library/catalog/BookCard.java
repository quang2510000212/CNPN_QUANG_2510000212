package vn.library.catalog;

import java.util.List;

/** Thẻ sách của hợp đồng API mục 4. */
public record BookCard(
        long id,
        String isbn,
        String title,
        List<Named> authors,
        Named category,
        Named publisher,
        int publishYear,
        String coverUrl,
        int totalCopies,
        int availableCopies) {}
