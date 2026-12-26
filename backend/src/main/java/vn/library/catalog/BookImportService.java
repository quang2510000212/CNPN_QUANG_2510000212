package vn.library.catalog;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import vn.library.audit.AuditAction;
import vn.library.audit.AuditLogService;

/**
 * Import sách từ Excel (FR-18). Mỗi dòng được kiểm tra bằng đúng {@link BookRequest} của API thêm
 * sách; tra cứu danh mục, ISBN, mã vạch làm theo lô, không theo từng dòng. Cả lần nhập là một giao
 * dịch.
 */
@Service
class BookImportService {

    // Thuộc tính của BookRequest → cột trong file, để báo lỗi theo thứ tự cột.
    private static final Map<String, Integer> COLUMN_OF_PROPERTY =
            Map.of(
                    "isbn", BookImportFormat.ISBN,
                    "title", BookImportFormat.TITLE,
                    "authorIds", BookImportFormat.AUTHORS,
                    "categoryId", BookImportFormat.CATEGORY,
                    "publisherId", BookImportFormat.PUBLISHER,
                    "publishYear", BookImportFormat.YEAR,
                    "description", BookImportFormat.DESCRIPTION,
                    "price", BookImportFormat.PRICE);

    private static final int BARCODE_MAX_LENGTH = 50;
    private static final int SHELF_MAX_LENGTH = 100;

    private final BookRepository books;
    private final CopyRepository copies;
    private final BookService bookService;
    private final Validator validator;
    private final AuditLogService auditLog;

    BookImportService(
            BookRepository books,
            CopyRepository copies,
            BookService bookService,
            Validator validator,
            AuditLogService auditLog) {
        this.books = books;
        this.copies = copies;
        this.bookService = bookService;
        this.validator = validator;
        this.auditLog = auditLog;
    }

    @Transactional
    ImportResult importBooks(MultipartFile file, boolean skipInvalidRows) {
        List<ImportRow> rows = BookImportParser.parse(file);
        RowChecker checker = new RowChecker(rows);

        List<NewBook> valid = new ArrayList<>();
        List<ImportResult.RowError> errors = new ArrayList<>();
        for (ImportRow row : rows) {
            List<String> messages = checker.check(row);
            if (messages.isEmpty()) {
                valid.add(checker.toNewBook(row));
            } else {
                errors.add(new ImportResult.RowError(row.number(), String.join("; ", messages)));
            }
        }

        boolean write = !valid.isEmpty() && (errors.isEmpty() || skipInvalidRows);
        if (!write) {
            return new ImportResult(0, errors.size(), errors);
        }
        try {
            bookService.insertAll(valid);
        } catch (DuplicateKeyException e) {
            // Người khác vừa thêm cùng ISBN hoặc mã vạch giữa lúc kiểm tra và lúc ghi.
            throw CatalogErrors.inUse(
                    "ISBN hoặc mã vạch vừa được thêm ở nơi khác, hãy tải lại file và nhập lại");
        }
        int copyCount = valid.stream().mapToInt(book -> book.copies().size()).sum();
        auditLog.record(
                AuditAction.IMPORT,
                "BOOK",
                null,
                "Nhập "
                        + valid.size()
                        + " sách, "
                        + copyCount
                        + " bản sao, bỏ qua "
                        + errors.size()
                        + " dòng lỗi");
        return new ImportResult(valid.size(), errors.size(), errors);
    }

    /** Kiểm tra từng dòng với dữ liệu đã tra cứu sẵn cho cả file. */
    private final class RowChecker {

        private final Map<String, Long> authors;
        private final Map<String, Long> categories;
        private final Map<String, Long> publishers;
        private final Set<String> existingIsbns;
        private final Set<String> existingBarcodes;
        private final Map<String, Integer> isbnRows = new HashMap<>();
        private final Map<String, Integer> barcodeRows = new HashMap<>();
        // Kết quả đã dựng của dòng vừa check, dùng lại ở toNewBook.
        private final Map<Integer, NewBook> built = new HashMap<>();

        RowChecker(List<ImportRow> rows) {
            authors = books.findIdsByLowerName(CatalogKind.AUTHOR);
            categories = books.findIdsByLowerName(CatalogKind.CATEGORY);
            publishers = books.findIdsByLowerName(CatalogKind.PUBLISHER);
            existingIsbns =
                    books.findExistingIsbns(
                            rows.stream()
                                    .map(row -> row.cell(BookImportFormat.ISBN))
                                    .filter(Objects::nonNull)
                                    .collect(Collectors.toSet()));
            existingBarcodes =
                    copies.findExistingBarcodes(
                            rows.stream()
                                    .flatMap(row -> split(row.cell(BookImportFormat.BARCODES)))
                                    .collect(Collectors.toSet()));
        }

        NewBook toNewBook(ImportRow row) {
            return built.get(row.number());
        }

        /** Mọi lỗi của dòng, theo thứ tự cột; trống nghĩa là dòng hợp lệ. */
        List<String> check(ImportRow row) {
            RowErrors errors = new RowErrors();
            row.problems()
                    .forEach(
                            problem -> {
                                errors.add(problem.column(), problem.message());
                                // Ô đã báo không đọc được thì không báo thêm "bị trống".
                                errors.block(problem.column());
                            });

            List<Long> authorIds = resolveAuthors(row, errors);
            Long categoryId =
                    resolveName(row, BookImportFormat.CATEGORY, categories, "Thể loại", errors);
            Long publisherId =
                    resolveName(
                            row, BookImportFormat.PUBLISHER, publishers, "Nhà xuất bản", errors);
            Integer year =
                    parseWhole(row, BookImportFormat.YEAR, "Năm xuất bản", errors, Integer.class);
            Long price = parseWhole(row, BookImportFormat.PRICE, "Giá sách", errors, Long.class);

            BookRequest request =
                    new BookRequest(
                            row.cell(BookImportFormat.ISBN),
                            row.cell(BookImportFormat.TITLE),
                            authorIds,
                            categoryId,
                            publisherId,
                            year,
                            row.cell(BookImportFormat.DESCRIPTION),
                            price);
            for (ConstraintViolation<BookRequest> violation : validator.validate(request)) {
                String property = violation.getPropertyPath().iterator().next().getName();
                errors.add(COLUMN_OF_PROPERTY.get(property), violation.getMessage());
            }

            List<NewBook.NewCopy> newCopies = checkCopies(row, errors);
            checkIsbn(row, errors);

            List<String> messages = errors.messages();
            if (messages.isEmpty()) {
                built.put(
                        row.number(),
                        new NewBook(
                                request.isbn(),
                                request.title(),
                                categoryId,
                                publisherId,
                                year,
                                request.description(),
                                price,
                                authorIds,
                                newCopies));
            }
            return messages;
        }

        private List<Long> resolveAuthors(ImportRow row, RowErrors errors) {
            Set<Long> ids = new LinkedHashSet<>();
            for (String name : split(row.cell(BookImportFormat.AUTHORS)).toList()) {
                Long id = authors.get(name.toLowerCase(Locale.ROOT));
                if (id == null) {
                    errors.add(
                            BookImportFormat.AUTHORS,
                            "Tác giả \"" + name + "\" chưa có trong danh mục");
                    errors.block(BookImportFormat.AUTHORS);
                } else {
                    ids.add(id);
                }
            }
            return List.copyOf(ids);
        }

        private Long resolveName(
                ImportRow row,
                int column,
                Map<String, Long> byName,
                String label,
                RowErrors errors) {
            String name = row.cell(column);
            if (name == null) {
                return null;
            }
            Long id = byName.get(name.toLowerCase(Locale.ROOT));
            if (id == null) {
                errors.add(column, label + " \"" + name + "\" chưa có trong danh mục");
                errors.block(column);
            }
            return id;
        }

        /** Năm, giá phải là số nguyên; "2020.0" chấp nhận, "2020.5" và chữ là lỗi dòng. */
        private <T extends Number> T parseWhole(
                ImportRow row, int column, String label, RowErrors errors, Class<T> type) {
            String text = row.cell(column);
            if (text == null) {
                return null;
            }
            try {
                BigDecimal value = new BigDecimal(text);
                return type.cast(
                        type == Integer.class
                                ? (Number) value.intValueExact()
                                : (Number) value.longValueExact());
            } catch (NumberFormatException | ArithmeticException e) {
                errors.add(column, label + " phải là số nguyên");
                errors.block(column);
                return null;
            }
        }

        private List<NewBook.NewCopy> checkCopies(ImportRow row, RowErrors errors) {
            String shelf = row.cell(BookImportFormat.SHELF);
            if (shelf != null && shelf.length() > SHELF_MAX_LENGTH) {
                errors.add(BookImportFormat.SHELF, "Vị trí kệ tối đa 100 ký tự");
            }
            List<NewBook.NewCopy> newCopies = new ArrayList<>();
            Set<String> inRow = new HashSet<>();
            for (String barcode : split(row.cell(BookImportFormat.BARCODES)).toList()) {
                if (barcode.length() > BARCODE_MAX_LENGTH) {
                    errors.add(
                            BookImportFormat.BARCODES,
                            "Mã vạch \"" + barcode + "\" tối đa 50 ký tự");
                } else if (!inRow.add(barcode)) {
                    errors.add(
                            BookImportFormat.BARCODES,
                            "Mã vạch \"" + barcode + "\" bị lặp trong dòng");
                } else if (existingBarcodes.contains(barcode)) {
                    errors.add(BookImportFormat.BARCODES, "Mã vạch \"" + barcode + "\" đã tồn tại");
                } else {
                    Integer firstRow = barcodeRows.putIfAbsent(barcode, row.number());
                    if (firstRow != null) {
                        errors.add(
                                BookImportFormat.BARCODES,
                                "Mã vạch \"" + barcode + "\" trùng với dòng " + firstRow);
                    }
                }
                newCopies.add(new NewBook.NewCopy(barcode, shelf));
            }
            return newCopies;
        }

        private void checkIsbn(ImportRow row, RowErrors errors) {
            String isbn = row.cell(BookImportFormat.ISBN);
            if (isbn == null) {
                return;
            }
            if (existingIsbns.contains(isbn)) {
                errors.add(BookImportFormat.ISBN, "ISBN đã tồn tại");
                return;
            }
            Integer firstRow = isbnRows.putIfAbsent(isbn, row.number());
            if (firstRow != null) {
                errors.add(BookImportFormat.ISBN, "ISBN trùng với dòng " + firstRow);
            }
        }
    }

    /** Các lỗi của một dòng, kèm cột để sắp theo thứ tự cột. */
    private static final class RowErrors {

        private record ColumnMessage(int column, String message) {}

        private final List<ColumnMessage> items = new ArrayList<>();
        private final Set<Integer> blocked = new HashSet<>();

        /** Từ đây ô này đã có lỗi gốc, các lỗi suy ra sau đó (ví dụ "bị trống") bị bỏ. */
        void block(int column) {
            blocked.add(column);
        }

        void add(int column, String message) {
            if (!blocked.contains(column)) {
                items.add(new ColumnMessage(column, message));
            }
        }

        List<String> messages() {
            return items.stream()
                    .sorted(Comparator.comparingInt(ColumnMessage::column))
                    .map(ColumnMessage::message)
                    .toList();
        }
    }

    private static Stream<String> split(String text) {
        if (text == null) {
            return Stream.empty();
        }
        return Stream.of(text.split(BookImportFormat.LIST_SEPARATOR))
                .map(String::strip)
                .filter(part -> !part.isEmpty());
    }
}
