package vn.library.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import org.apache.poi.hssf.usermodel.HSSFWorkbook;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpMethod;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.ResultActions;

/** FR-18: import sách từ Excel. */
class BookImportTest extends CatalogTestSupport {

    /** Ô công thức. */
    private record Formula(String text) {}

    private static final List<String> HEADERS = BookImportFormat.HEADERS;

    @BeforeEach
    void createCatalog() {
        insertCatalogEntry("category", "Văn học");
        insertCatalogEntry("category", "Khoa học");
        insertCatalogEntry("publisher", "Kim Đồng");
        insertCatalogEntry("author", "Tô Hoài");
        insertCatalogEntry("author", "Nam Cao");
    }

    /** Dòng hợp lệ; test sửa ô nào cần thử. */
    private static Object[] row(String isbn, String barcodes) {
        return new Object[] {
            isbn,
            "Dế Mèn phiêu lưu ký",
            "Tô Hoài",
            "Văn học",
            "Kim Đồng",
            "1941",
            "85000",
            "Mô tả",
            barcodes,
            "A1"
        };
    }

    private static Object[] with(Object[] row, int column, Object value) {
        Object[] copy = row.clone();
        copy[column] = value;
        return copy;
    }

    private static byte[] workbook(List<String> headers, List<Object[]> rows) throws IOException {
        try (Workbook workbook = new XSSFWorkbook();
                ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("Sách");
            Row header = sheet.createRow(0);
            for (int i = 0; i < headers.size(); i++) {
                header.createCell(i).setCellValue(headers.get(i));
            }
            for (int r = 0; r < rows.size(); r++) {
                Row row = sheet.createRow(r + 1);
                Object[] values = rows.get(r);
                for (int c = 0; c < values.length; c++) {
                    Cell cell = row.createCell(c);
                    switch (values[c]) {
                        case null -> cell.setBlank();
                        case Formula formula -> cell.setCellFormula(formula.text());
                        case Number number -> cell.setCellValue(number.doubleValue());
                        default -> cell.setCellValue(values[c].toString());
                    }
                }
            }
            workbook.write(out);
            return out.toByteArray();
        }
    }

    private static List<Object[]> rows(Object[]... rows) {
        return List.of(rows);
    }

    private static byte[] workbook(List<Object[]> rows) throws IOException {
        return workbook(HEADERS, rows);
    }

    private ResultActions importFile(String token, byte[] data, String skip) throws Exception {
        var request =
                multipart(HttpMethod.POST, "/api/books/import")
                        .file(
                                new MockMultipartFile(
                                        "file", "sach.xlsx", "application/octet-stream", data));
        if (skip != null) {
            request.param("skipInvalidRows", skip);
        }
        return mockMvc.perform(withToken(request, token));
    }

    private ResultActions importFile(byte[] data) throws Exception {
        return importFile(librarian, data, null);
    }

    private int count(String table) {
        return jdbc.queryForObject("SELECT count(*) FROM " + table, Integer.class);
    }

    // TC-18-01, FR-18: file đúng thì ghi sách, tác giả (không phân biệt hoa thường), bản sao.
    @Test
    void validFileCreatesBooksAuthorsAndAvailableCopies() throws Exception {
        Object[] second =
                with(row("9786040000402", null), BookImportFormat.AUTHORS, "tô hoài ; NAM CAO");

        importFile(workbook(rows(row("9786040000401", "BC-1; BC-2"), second)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.importedRows").value(2))
                .andExpect(jsonPath("$.skippedRows").value(0))
                .andExpect(jsonPath("$.errors", hasSize(0)));

        assertThat(count("book")).isEqualTo(2);
        assertThat(count("book_author")).isEqualTo(3);
        assertThat(
                        jdbc.queryForList(
                                "SELECT barcode || ':' || shelf_location || ':' || status"
                                        + " FROM book_copy ORDER BY barcode",
                                String.class))
                .containsExactly("BC-1:A1:AVAILABLE", "BC-2:A1:AVAILABLE");
        getJson("/api/books?q=9786040000401", null)
                .andExpect(jsonPath("$.items[0].totalCopies").value(2))
                .andExpect(jsonPath("$.items[0].availableCopies").value(2));
    }

    // FR-10: một dòng nhật ký IMPORT cho cả lần nhập, ghi số sách, bản sao, dòng lỗi.
    @Test
    void auditHasOneImportEntryForTheWholeRun() throws Exception {
        importFile(workbook(rows(row("9786040000401", "BC-1"), row("9786040000402", "BC-2"))));

        assertThat(auditEntries())
                .singleElement()
                .satisfies(
                        entry ->
                                assertThat(entry)
                                        .containsEntry("action", "IMPORT")
                                        .containsEntry("entity_type", "BOOK")
                                        .containsEntry(
                                                "detail",
                                                "Nhập 2 sách, 2 bản sao, bỏ qua 0 dòng lỗi"));
    }

    // FR-18: Excel hay lưu ISBN, năm, giá, mã vạch dạng số: không được thành "9.78E12" hay
    // "2020.0".
    @Test
    void numericCellsAreReadAsPlainDigits() throws Exception {
        Object[] numeric =
                new Object[] {
                    9786040000401.0,
                    "Sách",
                    "Tô Hoài",
                    "Văn học",
                    "Kim Đồng",
                    2020.0,
                    85000.0,
                    null,
                    123456789012.0,
                    null
                };

        importFile(workbook(rows(numeric)))
                .andExpect(jsonPath("$.importedRows").value(1))
                .andExpect(jsonPath("$.errors", hasSize(0)));

        assertThat(jdbc.queryForMap("SELECT isbn, publish_year, price FROM book"))
                .containsEntry("isbn", "9786040000401")
                .containsEntry("publish_year", 2020)
                .containsEntry("price", 85000L);
        assertThat(jdbc.queryForObject("SELECT barcode FROM book_copy", String.class))
                .isEqualTo("123456789012");
    }

    // FR-18: mặc định có một dòng lỗi thì không ghi gì; báo lỗi theo số dòng Excel (tiêu đề là 1).
    @Test
    void oneInvalidRowBlocksTheWholeFileByDefault() throws Exception {
        importFile(
                        workbook(
                                rows(
                                        row("9786040000401", null),
                                        with(
                                                row("9786040000402", null),
                                                BookImportFormat.PRICE,
                                                "0"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.importedRows").value(0))
                .andExpect(jsonPath("$.skippedRows").value(1))
                .andExpect(jsonPath("$.errors[0].row").value(3))
                .andExpect(jsonPath("$.errors[0].message").value("Giá sách phải lớn hơn 0"));

        assertThat(count("book")).isZero();
        assertThat(auditEntries()).isEmpty();
    }

    // FR-18: bỏ qua dòng lỗi thì ghi các dòng đúng, vẫn báo lỗi.
    @Test
    void skipInvalidRowsImportsOnlyTheValidOnes() throws Exception {
        importFile(
                        librarian,
                        workbook(
                                rows(
                                        row("9786040000401", null),
                                        with(
                                                row("9786040000402", null),
                                                BookImportFormat.PRICE,
                                                "-1"),
                                        row("9786040000403", null))),
                        "true")
                .andExpect(jsonPath("$.importedRows").value(2))
                .andExpect(jsonPath("$.skippedRows").value(1))
                .andExpect(jsonPath("$.errors[0].row").value(3));

        assertThat(jdbc.queryForList("SELECT isbn FROM book ORDER BY isbn", String.class))
                .containsExactly("9786040000401", "9786040000403");
        assertThat(auditEntries())
                .singleElement()
                .satisfies(
                        entry ->
                                assertThat(entry)
                                        .containsEntry(
                                                "detail",
                                                "Nhập 2 sách, 0 bản sao, bỏ qua 1 dòng lỗi"));
    }

    // FR-18: không có dòng nào được ghi thì không để lại nhật ký IMPORT.
    @Test
    void noAuditWhenNothingIsWritten() throws Exception {
        importFile(
                        librarian,
                        workbook(rows(with(row("1", null), BookImportFormat.PRICE, "0"))),
                        "true")
                .andExpect(jsonPath("$.importedRows").value(0));

        assertThat(auditEntries()).isEmpty();
    }

    // FR-18: báo mọi lỗi của dòng trong một lần, theo thứ tự cột, để người dùng sửa một lượt.
    @Test
    void allErrorsOfARowAreReportedTogether() throws Exception {
        Object[] bad =
                new Object[] {
                    null,
                    null,
                    "Tô Hoài; Không Có",
                    "Thể loại lạ",
                    "Kim Đồng",
                    "abc",
                    "0",
                    null,
                    null,
                    null
                };

        importFile(workbook(rows(bad)))
                .andExpect(status().isOk())
                .andExpect(
                        jsonPath("$.errors[0].message")
                                .value(
                                        "ISBN không được để trống; Tên sách không được để trống;"
                                                + " Tác giả \"Không Có\" chưa có trong danh mục;"
                                                + " Thể loại \"Thể loại lạ\" chưa có trong danh mục;"
                                                + " Năm xuất bản phải là số nguyên; Giá sách phải lớn hơn 0"));
    }

    // CH-04: giá trống cũng là lỗi dòng, cùng câu thông báo với màn hình thêm sách.
    @Test
    void blankPriceIsARowError() throws Exception {
        importFile(workbook(rows(with(row("9786040000401", null), BookImportFormat.PRICE, null))))
                .andExpect(jsonPath("$.errors[0].message").value("Giá sách phải lớn hơn 0"));
    }

    // FR-18: công thức và số lẻ ở cột năm, giá là lỗi dòng.
    @Test
    void formulaAndFractionalNumbersAreRowErrors() throws Exception {
        List<Object[]> rows =
                List.of(
                        with(
                                row("9786040000401", null),
                                BookImportFormat.PRICE,
                                new Formula("40000+45000")),
                        with(row("9786040000402", null), BookImportFormat.YEAR, 2020.5),
                        with(row("9786040000403", null), BookImportFormat.PRICE, 85000.5),
                        with(row("9786040000404", null), BookImportFormat.YEAR, "2020.0"));

        importFile(librarian, workbook(rows), "true")
                .andExpect(jsonPath("$.importedRows").value(1))
                .andExpect(jsonPath("$.errors[0].message").value("Giá: không được dùng công thức"))
                .andExpect(jsonPath("$.errors[1].message").value("Năm xuất bản phải là số nguyên"))
                .andExpect(jsonPath("$.errors[2].message").value("Giá sách phải là số nguyên"));
    }

    // FR-18: giá dạng chữ nhận chữ số liền hoặc nhóm nghìn ba chữ số; ghi đúng vào CSDL.
    @Test
    void textPricesAcceptPlainDigitsAndThousandsGroups() throws Exception {
        importFile(
                        workbook(
                                rows(
                                        with(
                                                row("9786040000401", null),
                                                BookImportFormat.PRICE,
                                                "85000"),
                                        with(
                                                row("9786040000402", null),
                                                BookImportFormat.PRICE,
                                                "85.000"),
                                        with(
                                                row("9786040000403", null),
                                                BookImportFormat.PRICE,
                                                "1.250.000"),
                                        with(
                                                row("9786040000404", null),
                                                BookImportFormat.PRICE,
                                                85000.0))))
                .andExpect(jsonPath("$.importedRows").value(4));

        assertThat(jdbc.queryForList("SELECT price FROM book ORDER BY isbn", Long.class))
                .containsExactly(85000L, 85000L, 1250000L, 85000L);
    }

    // FR-18: giá chữ dạng khác không đoán: lỗi dòng, không ghi gì. Ô số 85.5 vẫn là lỗi như trước.
    @Test
    void ambiguousTextPricesAreRowErrors() throws Exception {
        for (String price : List.of("85.5", "85,000", "1e5", "-5", "85.00", "1.25", "8.5000")) {
            importFile(
                            workbook(
                                    rows(
                                            with(
                                                    row("9786040000401", null),
                                                    BookImportFormat.PRICE,
                                                    price))))
                    .andExpect(jsonPath("$.importedRows").value(0))
                    .andExpect(jsonPath("$.errors", hasSize(1)))
                    .andExpect(
                            jsonPath("$.errors[0].message")
                                    .value("Giá: phải là số nguyên, viết 85000 hoặc 85.000"));
            assertThat(count("book")).isZero();
        }
    }

    // FR-18: nhóm nghìn chỉ áp dụng cho giá; năm "2.020" là lỗi.
    @Test
    void thousandsGroupingDoesNotApplyToYear() throws Exception {
        importFile(workbook(rows(with(row("9786040000401", null), BookImportFormat.YEAR, "2.020"))))
                .andExpect(jsonPath("$.importedRows").value(0))
                .andExpect(jsonPath("$.errors[0].message").value("Năm xuất bản phải là số nguyên"));
    }

    /**
     * .xlsx hợp lệ dưới 5 MB nhưng sheet bung ra {@code expandedBytes}: chèn một chú thích XML dài
     * làm bằng khối ngẫu nhiên lặp lại, nén được vài chục lần (dưới ngưỡng tỉ lệ nén của POI, nên
     * chỉ giới hạn dung lượng bung chặn được).
     */
    private static byte[] highlyCompressedWorkbook(int expandedBytes) throws IOException {
        byte[] template = workbook(rows(row("9786040000401", null)));
        java.util.Random random = new java.util.Random(7);
        byte[] block = new byte[300];
        for (int i = 0; i < block.length; i++) {
            block[i] = (byte) ('a' + random.nextInt(26));
        }
        try (var zipIn = new java.util.zip.ZipInputStream(new ByteArrayInputStream(template));
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                var zipOut = new java.util.zip.ZipOutputStream(out)) {
            for (java.util.zip.ZipEntry entry; (entry = zipIn.getNextEntry()) != null; ) {
                zipOut.putNextEntry(new java.util.zip.ZipEntry(entry.getName()));
                byte[] content = zipIn.readAllBytes();
                if (entry.getName().equals("xl/worksheets/sheet1.xml")) {
                    String xml = new String(content, java.nio.charset.StandardCharsets.UTF_8);
                    int at = xml.indexOf("<sheetData");
                    zipOut.write(
                            xml.substring(0, at).getBytes(java.nio.charset.StandardCharsets.UTF_8));
                    zipOut.write("<!--".getBytes(java.nio.charset.StandardCharsets.UTF_8));
                    for (int written = 0; written < expandedBytes; written += block.length) {
                        zipOut.write(block);
                        // Vài byte đổi mỗi lần lặp để tỉ lệ nén dưới 100 lần (ngưỡng của POI).
                        for (int i = 0; i < 5; i++) {
                            zipOut.write('a' + random.nextInt(26));
                        }
                    }
                    zipOut.write("-->".getBytes(java.nio.charset.StandardCharsets.UTF_8));
                    zipOut.write(
                            xml.substring(at).getBytes(java.nio.charset.StandardCharsets.UTF_8));
                } else {
                    zipOut.write(content);
                }
                zipOut.closeEntry();
            }
            zipOut.finish();
            return out.toByteArray();
        }
    }

    // FR-18, NFR bảo mật: file dưới 5 MB nhưng bung ra hàng chục MB bị từ chối 400, không đọc hết.
    @Test
    void fileThatExpandsTooLargeIsRejected() throws Exception {
        byte[] bomb = highlyCompressedWorkbook(80 * 1024 * 1024);
        assertThat((long) bomb.length).isLessThan(BookImportFormat.MAX_BYTES);

        importFile(bomb)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].code").value("INVALID_FILE"));
        assertThat(count("book")).isZero();
    }

    // FR-18: file thật khoảng 5.000 dòng vẫn nhập được.
    @Test
    void fileWithFiveThousandRowsStillImports() throws Exception {
        List<Object[]> many = new ArrayList<>();
        for (int i = 0; i < 5000; i++) {
            many.add(row(String.format("97860400%05d", i), null));
        }
        byte[] data = workbook(many);
        assertThat((long) data.length).isLessThan(BookImportFormat.MAX_BYTES);

        importFile(data).andExpect(jsonPath("$.importedRows").value(5000));
        assertThat(count("book")).isEqualTo(5000);
    }

    // FR-18: dòng trống hoàn toàn (kể cả toàn khoảng trắng, hoặc không tồn tại) bị bỏ qua.
    @Test
    void completelyBlankRowsAreIgnored() throws Exception {
        Object[] blank = new Object[10];
        Object[] spaces = new Object[] {"  ", " ", null, null, null, null, null, null, null, " "};

        importFile(workbook(rows(blank, row("9786040000401", null), spaces, blank)))
                .andExpect(jsonPath("$.importedRows").value(1))
                .andExpect(jsonPath("$.skippedRows").value(0))
                .andExpect(jsonPath("$.errors", hasSize(0)));
    }

    // FR-18: ISBN trùng với sách có sẵn, trùng trong file, mã vạch trùng cả hai kiểu: lỗi dòng.
    @Test
    void duplicateIsbnAndBarcodeAreRowErrors() throws Exception {
        long existing = insertBook("9786040000999", "Sách có sẵn");
        insertCopy(existing, "BC-OLD", "AVAILABLE");
        List<Object[]> rows =
                List.of(
                        row("9786040000401", "BC-1"),
                        row("9786040000401", "BC-2"),
                        row("9786040000999", "BC-3"),
                        row("9786040000402", "BC-1"),
                        row("9786040000403", "BC-OLD"),
                        row("9786040000404", "BC-4; BC-4"));

        importFile(librarian, workbook(rows), "true")
                .andExpect(jsonPath("$.importedRows").value(1))
                .andExpect(jsonPath("$.errors[0].message").value("ISBN trùng với dòng 2"))
                .andExpect(jsonPath("$.errors[1].message").value("ISBN đã tồn tại"))
                .andExpect(
                        jsonPath("$.errors[2].message").value("Mã vạch \"BC-1\" trùng với dòng 2"))
                .andExpect(jsonPath("$.errors[3].message").value("Mã vạch \"BC-OLD\" đã tồn tại"))
                .andExpect(
                        jsonPath("$.errors[4].message")
                                .value("Mã vạch \"BC-4\" bị lặp trong dòng"));
    }

    // Độ dài cột: ISBN, mã vạch, kệ vượt là lỗi dòng, không để CSDL ném 500.
    @Test
    void overlongValuesAreRowErrors() throws Exception {
        Object[] bad =
                with(row("9".repeat(21), "B".repeat(51)), BookImportFormat.SHELF, "k".repeat(101));

        importFile(workbook(rows(bad)))
                .andExpect(status().isOk())
                .andExpect(
                        jsonPath("$.errors[0].message")
                                .value(
                                        "ISBN tối đa 20 ký tự; Mã vạch \""
                                                + "B".repeat(51)
                                                + "\" tối đa 50 ký tự; Vị trí kệ tối đa 100 ký tự"));
    }

    // FR-18: file không đọc được, sai mẫu hoặc không phải .xlsx là 400 INVALID_FILE.
    @Test
    void unreadableOrWrongTemplateFilesAreInvalidFile() throws Exception {
        List<String> wrongHeaders = new ArrayList<>(HEADERS);
        wrongHeaders.set(2, "Người viết");
        ByteArrayOutputStream xls = new ByteArrayOutputStream();
        try (Workbook legacy = new HSSFWorkbook()) {
            legacy.createSheet().createRow(0).createCell(0).setCellValue("ISBN");
            legacy.write(xls);
        }

        for (byte[] data :
                List.of(
                        workbook(wrongHeaders, rows()),
                        workbook(HEADERS.subList(0, 9), rows()),
                        "ISBN,Tên sách\n1,A".getBytes(),
                        xls.toByteArray(),
                        new byte[0])) {
            importFile(data)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("INVALID_FILE"))
                    .andExpect(jsonPath("$.errors[0].field").value("file"));
        }
        mockMvc.perform(withToken(multipart(HttpMethod.POST, "/api/books/import"), librarian))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_FILE"));
    }

    // Quá 5 MB do lớp kiểm tra của ứng dụng (giới hạn của máy chủ có test riêng ở UploadLimitTest).
    @Test
    void fileOverFiveMegabytesIsInvalidFile() throws Exception {
        importFile(new byte[5 * 1024 * 1024 + 1])
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_FILE"));
    }

    // Đọc được file thì luôn 200, kể cả khi chỉ có tiêu đề.
    @Test
    void headerOnlyFileIsReadableAndImportsNothing() throws Exception {
        importFile(workbook(rows()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.importedRows").value(0))
                .andExpect(jsonPath("$.skippedRows").value(0));
    }

    // NFR-07: số câu truy vấn của lần nhập không tăng theo số dòng (không tra CSDL từng dòng).
    @Test
    void statementCountDoesNotGrowWithTheNumberOfRows() throws Exception {
        List<Object[]> rows = new ArrayList<>();
        for (int i = 0; i < 300; i++) {
            rows.add(row("97860500" + String.format("%05d", i), "BC-" + i + "; BC-" + i + "x"));
        }
        Logger sqlLog =
                (Logger) LoggerFactory.getLogger("org.springframework.jdbc.core.JdbcTemplate");
        Level previous = sqlLog.getLevel();
        ListAppender<ILoggingEvent> appender = new ListAppender<>();
        appender.start();
        sqlLog.setLevel(Level.DEBUG);
        sqlLog.addAppender(appender);
        try {
            importFile(workbook(rows)).andExpect(jsonPath("$.importedRows").value(300));
        } finally {
            sqlLog.detachAppender(appender);
            sqlLog.setLevel(previous);
        }

        long statements =
                appender.list.stream()
                        .map(ILoggingEvent::getFormattedMessage)
                        .filter(message -> message.startsWith("Executing prepared SQL statement"))
                        .count();
        assertThat(count("book_copy")).isEqualTo(600);
        assertThat(statements).isLessThan(20);
    }

    // FR-18: người chỉ xem sách, độc giả không nhập được.
    @Test
    void readerCannotImportOrDownloadTheTemplate() throws Exception {
        importFile(reader, workbook(rows()), null).andExpect(status().isForbidden());
        mockMvc.perform(withToken(get("/api/books/import-template"), reader))
                .andExpect(status().isForbidden());
    }

    // FR-18: file mẫu có đúng tiêu đề, cột ISBN, mã vạch định dạng Text; nhập lại file mẫu trống
    // được (không có dòng ví dụ nào bị ghi nhầm).
    @Test
    void templateHasTheHeadersAndImportsAsEmpty() throws Exception {
        byte[] template =
                mockMvc.perform(withToken(get("/api/books/import-template"), librarian))
                        .andExpect(status().isOk())
                        .andReturn()
                        .getResponse()
                        .getContentAsByteArray();

        try (Workbook workbook = new XSSFWorkbook(new ByteArrayInputStream(template))) {
            Row header = workbook.getSheetAt(0).getRow(0);
            for (int i = 0; i < HEADERS.size(); i++) {
                assertThat(header.getCell(i).getStringCellValue()).isEqualTo(HEADERS.get(i));
            }
            assertThat(workbook.getSheetAt(0).getLastRowNum()).isZero();
            assertThat(
                            workbook.getSheetAt(0)
                                    .getColumnStyle(BookImportFormat.ISBN)
                                    .getDataFormatString())
                    .isEqualTo("@");
        }
        importFile(template)
                .andExpect(jsonPath("$.importedRows").value(0))
                .andExpect(jsonPath("$.errors", hasSize(0)));
    }
}
