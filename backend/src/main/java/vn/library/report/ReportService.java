package vn.library.report;

import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.library.common.BusinessException;
import vn.library.common.ErrorResponse;
import vn.library.fine.FineStatus;
import vn.library.loan.LateFee;
import vn.library.loan.LoanRulesRepository;
import vn.library.loan.OverdueDays;

/** Ba loại báo cáo (FR-38). */
@Service
class ReportService {

    /** Kỳ dài nhất, tính cả ngày đầu và ngày cuối. */
    private static final int MAX_PERIOD_DAYS = 366;

    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private record Period(LocalDate from, LocalDate to) {
        String description() {
            return "Kỳ báo cáo: " + DATE.format(from) + " - " + DATE.format(to);
        }
    }

    private final ReportQuery query;
    private final LoanRulesRepository loanRules;
    private final Clock clock;

    ReportService(ReportQuery query, LoanRulesRepository loanRules, Clock clock) {
        this.query = query;
        this.loanRules = loanRules;
        this.clock = clock;
    }

    /** {@code from}, {@code to} dạng yyyy-MM-dd; báo cáo quá hạn bỏ qua cả hai. */
    @Transactional(readOnly = true)
    public ReportData build(String type, String from, String to) {
        return switch (type) {
            case "loans" -> loans(period(from, to));
            case "overdue" -> overdue();
            case "fines" -> fines(period(from, to));
            default -> throw invalid("type", "Loại báo cáo không hợp lệ");
        };
    }

    private ReportData loans(Period period) {
        List<List<Object>> rows =
                query.loans(period.from(), period.to()).stream()
                        .map(
                                item ->
                                        row(
                                                item.loanId(),
                                                item.cardNumber(),
                                                item.readerName(),
                                                item.bookTitle(),
                                                item.barcode(),
                                                item.borrowedDate(),
                                                item.dueDate(),
                                                item.returnedOn(),
                                                conditionLabel(item.returnCondition())))
                        .toList();
        return new ReportData(
                "BÁO CÁO MƯỢN TRẢ",
                "Mượn trả",
                period.description(),
                List.of(
                        "Mã phiếu",
                        "Mã thẻ",
                        "Độc giả",
                        "Sách",
                        "Mã vạch",
                        "Ngày mượn",
                        "Hạn trả",
                        "Ngày trả",
                        "Tình trạng"),
                new float[] {0.8f, 1.1f, 1.8f, 2.4f, 1.2f, 1.1f, 1.1f, 1.1f, 1.1f},
                Set.of(),
                rows);
    }

    private ReportData overdue() {
        LocalDate today = LocalDate.now(clock);
        long finePerDay = loanRules.current().finePerDay();
        List<List<Object>> rows =
                query.overdue(today).stream()
                        .map(
                                item -> {
                                    int days = OverdueDays.between(item.dueDate(), today);
                                    return row(
                                            item.cardNumber(),
                                            item.readerName(),
                                            item.bookTitle(),
                                            item.barcode(),
                                            item.dueDate(),
                                            days,
                                            LateFee.of(days, finePerDay));
                                })
                        .toList();
        return new ReportData(
                "BÁO CÁO SÁCH QUÁ HẠN",
                "Quá hạn",
                "Tính đến ngày " + DATE.format(today),
                List.of(
                        "Mã thẻ",
                        "Độc giả",
                        "Sách",
                        "Mã vạch",
                        "Hạn trả",
                        "Số ngày trễ",
                        "Phạt dự kiến"),
                new float[] {1.1f, 2, 2.6f, 1.2f, 1.1f, 0.9f, 1.2f},
                Set.of(6),
                rows);
    }

    private ReportData fines(Period period) {
        List<ReportQuery.FineRow> fines = query.fines(period.from(), period.to());
        List<List<Object>> rows = new ArrayList<>();
        long total = 0;
        long collected = 0;
        for (ReportQuery.FineRow fine : fines) {
            boolean isPaid = fine.status() == FineStatus.PAID;
            total += fine.amount();
            collected += isPaid ? fine.amount() : 0;
            rows.add(
                    row(
                            fine.id(),
                            fine.cardNumber(),
                            fine.readerName(),
                            fine.bookTitle(),
                            fine.type().label(),
                            fine.amount(),
                            isPaid ? "Đã đóng" : "Chưa đóng",
                            fine.createdOn(),
                            fine.paidOn(),
                            fine.paidBy()));
        }
        rows.add(totalRow("Tổng phát sinh", total));
        rows.add(totalRow("Đã thu", collected));
        rows.add(totalRow("Chưa thu", total - collected));
        return new ReportData(
                "BÁO CÁO TIỀN PHẠT",
                "Tiền phạt",
                period.description(),
                List.of(
                        "Mã",
                        "Mã thẻ",
                        "Độc giả",
                        "Sách",
                        "Lý do",
                        "Số tiền",
                        "Trạng thái",
                        "Ngày phát sinh",
                        "Ngày thu",
                        "Người thu"),
                new float[] {0.6f, 1.1f, 1.7f, 2.2f, 1.1f, 1.2f, 1, 1.1f, 1.1f, 1},
                Set.of(5),
                rows);
    }

    // Nhãn tổng nằm ở cột "Lý do", số tiền thẳng cột "Số tiền".
    private static List<Object> totalRow(String label, long amount) {
        return row(null, null, null, null, label, amount, null, null, null, null);
    }

    private static List<Object> row(Object... cells) {
        return Arrays.asList(cells);
    }

    // Nhãn giống màn hình trả sách (SCR-11); chưa trả thì vẫn đang mượn.
    private static String conditionLabel(String returnCondition) {
        if (returnCondition == null) {
            return "Đang mượn";
        }
        return switch (returnCondition) {
            case "GOOD" -> "Bình thường";
            case "DAMAGED" -> "Hư hỏng";
            case "LOST" -> "Mất";
            default -> returnCondition;
        };
    }

    private static Period period(String from, String to) {
        LocalDate start = date("from", from);
        LocalDate end = date("to", to);
        if (start.isAfter(end)) {
            throw invalid("from", "Ngày đầu không được sau ngày cuối");
        }
        if (ChronoUnit.DAYS.between(start, end) + 1 > MAX_PERIOD_DAYS) {
            throw invalid("to", "Kỳ báo cáo tối đa 366 ngày");
        }
        return new Period(start, end);
    }

    private static LocalDate date(String field, String value) {
        if (value == null || value.isBlank()) {
            throw invalid(field, "Vui lòng chọn kỳ báo cáo");
        }
        try {
            return LocalDate.parse(value);
        } catch (DateTimeParseException e) {
            throw invalid(field, "Ngày không hợp lệ");
        }
    }

    static BusinessException invalid(String field, String message) {
        return new BusinessException(
                HttpStatus.BAD_REQUEST,
                "VALIDATION_ERROR",
                "Dữ liệu không hợp lệ",
                List.of(new ErrorResponse.FieldDetail(field, "Invalid", message)));
    }
}
