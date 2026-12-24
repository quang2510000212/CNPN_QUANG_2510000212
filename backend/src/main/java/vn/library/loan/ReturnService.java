package vn.library.loan;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.library.audit.AuditAction;
import vn.library.audit.AuditLogService;
import vn.library.catalog.CirculationCopy;
import vn.library.catalog.CopyCirculation;
import vn.library.catalog.CopyStatus;
import vn.library.common.BusinessException;
import vn.library.common.ErrorResponse;
import vn.library.common.TimeConfig;
import vn.library.fine.FineRepository;
import vn.library.fine.FineResponse;
import vn.library.fine.FineType;

/** Nhận trả sách (FR-28, FR-29). */
@Service
class ReturnService {

    private static final String ENTITY = "LOAN_ITEM";

    private final ReturnRepository returns;
    private final LoanItemQuery loanItems;
    private final LoanRulesRepository loanRules;

    private final CopyCirculation circulation;
    private final FineRepository fines;
    private final AuditLogService auditLog;
    private final Clock clock;

    ReturnService(
            ReturnRepository returns,
            LoanItemQuery loanItems,
            LoanRulesRepository loanRules,
            CopyCirculation circulation,
            FineRepository fines,
            AuditLogService auditLog,
            Clock clock) {
        this.returns = returns;
        this.loanItems = loanItems;
        this.loanRules = loanRules;
        this.circulation = circulation;
        this.fines = fines;
        this.auditLog = auditLog;
        this.clock = clock;
    }

    /**
     * Trả nhiều cuốn trong một giao dịch: một cuốn lỗi thì không ghi gì. Khóa độc giả → đầu sách →
     * bản sao → lượt mượn, rồi mới đọc trạng thái trả để hai lần trả cùng lúc không phạt hai lần.
     */
    @Transactional
    public ReturnResponse returnItems(ReturnRequest request, String returnedBy) {
        List<ReturnRequest.Line> lines = request.items();
        rejectDuplicates(lines);
        List<Long> itemIds = lines.stream().map(ReturnRequest.Line::loanItemId).toList();

        Map<Long, ReturnRepository.ReturnTarget> targets =
                returns.findTargets(itemIds).stream()
                        .collect(
                                Collectors.toMap(
                                        ReturnRepository.ReturnTarget::loanItemId,
                                        Function.identity()));
        if (targets.size() < itemIds.size()) {
            throw noSuchLoanItem();
        }
        returns.lockReaders(
                targets.values().stream().map(ReturnRepository.ReturnTarget::readerId).toList());
        Map<Long, CirculationCopy> copies =
                circulation
                        .lock(
                                targets.values().stream()
                                        .map(ReturnRepository.ReturnTarget::copyId)
                                        .toList())
                        .stream()
                        .collect(Collectors.toMap(CirculationCopy::id, Function.identity()));
        Map<Long, ReturnRepository.LockedLoanItem> locked =
                returns.lockLoanItems(itemIds).stream()
                        .collect(
                                Collectors.toMap(
                                        ReturnRepository.LockedLoanItem::id, Function.identity()));
        rejectReturned(itemIds, locked);

        LoanRules rules = loanRules.current();
        Instant now = clock.instant();
        LocalDate today = LocalDate.ofInstant(now, TimeConfig.VIETNAM_ZONE);
        List<Long> fineIds = new ArrayList<>();
        for (ReturnRequest.Line line : lines) {
            long itemId = line.loanItemId();
            CirculationCopy copy = copies.get(targets.get(itemId).copyId());
            returns.markReturned(itemId, line.condition(), now, returnedBy);
            circulation.markReturned(copy, statusAfter(line.condition()));
            int overdueDays = OverdueDays.between(locked.get(itemId).dueDate(), today);
            long charged = 0;
            for (Map.Entry<FineType, Long> fine :
                    finesFor(line.condition(), overdueDays, copy.bookPrice(), rules).entrySet()) {
                fineIds.add(fines.insert(itemId, fine.getKey(), fine.getValue()));
                charged += fine.getValue();
            }
            auditLog.record(
                    AuditAction.RETURN,
                    ENTITY,
                    String.valueOf(itemId),
                    copy.barcode() + ": " + line.condition() + ", phạt " + charged + " đồng");
        }

        List<FineResponse> created = fines.findByIds(fineIds);
        return new ReturnResponse(
                loanItems.findByIds(itemIds),
                created,
                created.stream().mapToLong(FineResponse::amount).sum());
    }

    /** Trễ và hỏng hoặc mất là hai khoản riêng; khoản bằng 0 không tạo (FR-29). */
    private static Map<FineType, Long> finesFor(
            ReturnCondition condition, int overdueDays, long bookPrice, LoanRules rules) {
        Map<FineType, Long> amounts = new EnumMap<>(FineType.class);
        amounts.put(FineType.LATE, LateFee.of(overdueDays, rules.finePerDay()));
        if (condition == ReturnCondition.DAMAGED) {
            amounts.put(FineType.DAMAGED, PriceFine.of(bookPrice, rules.damageFineRate()));
        } else if (condition == ReturnCondition.LOST) {
            amounts.put(FineType.LOST, PriceFine.of(bookPrice, rules.lostFineRate()));
        }
        amounts.values().removeIf(amount -> amount == 0);
        return amounts;
    }

    private static CopyStatus statusAfter(ReturnCondition condition) {
        return switch (condition) {
            case GOOD -> CopyStatus.AVAILABLE;
            case DAMAGED -> CopyStatus.DAMAGED;
            case LOST -> CopyStatus.LOST;
        };
    }

    private static void rejectDuplicates(List<ReturnRequest.Line> lines) {
        Set<Long> seen = new HashSet<>();
        List<ErrorResponse.FieldDetail> errors = new ArrayList<>();
        for (int i = 0; i < lines.size(); i++) {
            if (!seen.add(lines.get(i).loanItemId())) {
                errors.add(
                        new ErrorResponse.FieldDetail(
                                "items[" + i + "].loanItemId",
                                "DUPLICATE",
                                "Một lượt mượn chỉ được chọn một lần"));
            }
        }
        if (!errors.isEmpty()) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Dữ liệu không hợp lệ", errors);
        }
    }

    private static void rejectReturned(
            List<Long> itemIds, Map<Long, ReturnRepository.LockedLoanItem> locked) {
        List<ErrorResponse.FieldDetail> errors = new ArrayList<>();
        for (int i = 0; i < itemIds.size(); i++) {
            if (locked.get(itemIds.get(i)).returned()) {
                errors.add(
                        new ErrorResponse.FieldDetail(
                                "items[" + i + "].loanItemId", "ALREADY_RETURNED", "Sách đã trả"));
            }
        }
        if (!errors.isEmpty()) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST, "ALREADY_RETURNED", "Sách đã trả", errors);
        }
    }

    private static BusinessException noSuchLoanItem() {
        return new BusinessException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy lượt mượn");
    }

    /** Phạt dự kiến tính theo quy định hiện tại, chưa ghi khoản phạt nào. */
    @Transactional(readOnly = true)
    public OpenLoanItemResponse findOpen(String barcode) {
        if (barcode == null || barcode.isBlank()) {
            throw missingBarcode();
        }
        ReturnRepository.OpenLoanItem open =
                returns.findOpenByBarcode(barcode.strip()).orElseThrow(ReturnService::noOpenLoan);
        LoanItemResponse item = loanItems.findByIds(List.of(open.loanItemId())).get(0);
        return new OpenLoanItemResponse(
                item,
                open.loanId(),
                open.reader(),
                item.overdueDays(),
                LateFee.of(item.overdueDays(), loanRules.current().finePerDay()));
    }

    private static BusinessException missingBarcode() {
        return new BusinessException(
                HttpStatus.BAD_REQUEST,
                "VALIDATION_ERROR",
                "Dữ liệu không hợp lệ",
                List.of(
                        new ErrorResponse.FieldDetail(
                                "barcode", "NotBlank", "Mã vạch không được để trống")));
    }

    private static BusinessException noOpenLoan() {
        return new BusinessException(
                HttpStatus.NOT_FOUND, "NOT_FOUND", "Không có lượt mượn đang mở cho mã vạch này");
    }
}
