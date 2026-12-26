package vn.library.fine;

import java.time.Clock;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.library.audit.AuditAction;
import vn.library.audit.AuditLogService;
import vn.library.common.BusinessException;
import vn.library.common.PageResponse;

/** Khoản phạt (FR-34 đến FR-36). */
@Service
class FineService {

    private static final String ENTITY = "FINE";

    private final FineRepository fines;
    private final AuditLogService auditLog;
    private final Clock clock;

    FineService(FineRepository fines, AuditLogService auditLog, Clock clock) {
        this.fines = fines;
        this.auditLog = auditLog;
        this.clock = clock;
    }

    /** Thu đủ một khoản bằng tiền mặt; khoản đã thu thì không ghi lại người thu, thời điểm. */
    @Transactional
    public FineResponse pay(long id, String paidBy) {
        boolean paid = fines.markPaid(id, clock.instant(), paidBy);
        FineResponse fine =
                fines.findByIds(List.of(id)).stream()
                        .findFirst()
                        .orElseThrow(FineService::notFound);
        if (!paid) {
            throw new BusinessException(
                    HttpStatus.CONFLICT, "FINE_ALREADY_PAID", "Khoản phạt đã được thu");
        }
        auditLog.record(
                AuditAction.PAY_FINE,
                ENTITY,
                String.valueOf(id),
                "Thu "
                        + fine.amount()
                        + " đồng, "
                        + fine.type()
                        + ", thẻ "
                        + fine.reader().cardNumber()
                        + ", sách "
                        + fine.barcode());
        return fine;
    }

    @Transactional(readOnly = true)
    public PageResponse<FineResponse> search(FineFilter filter, Pageable page) {
        return fines.search(filter, page);
    }

    /** Biên nhận chỉ có cho khoản đã thu (FR-36). */
    @Transactional(readOnly = true)
    public byte[] receipt(long id) {
        FineResponse fine =
                fines.findByIds(List.of(id)).stream()
                        .findFirst()
                        .orElseThrow(FineService::notFound);
        if (fine.status() != FineStatus.PAID) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "FINE_NOT_PAID",
                    "Khoản phạt chưa thu nên chưa có biên nhận");
        }
        return FineReceipt.write(fine);
    }

    private static BusinessException notFound() {
        return new BusinessException(
                HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy khoản phạt");
    }
}
