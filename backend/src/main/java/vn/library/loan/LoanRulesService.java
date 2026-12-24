package vn.library.loan;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.library.audit.AuditAction;
import vn.library.audit.AuditLogService;

/** Xem và sửa quy định mượn (FR-24). Đổi quy định không tính lại hạn trả, khoản phạt đã tạo. */
@Service
class LoanRulesService {

    private final LoanRulesRepository rules;
    private final AuditLogService auditLog;

    LoanRulesService(LoanRulesRepository rules, AuditLogService auditLog) {
        this.rules = rules;
        this.auditLog = auditLog;
    }

    LoanRules current() {
        return rules.current();
    }

    @Transactional
    LoanRules update(LoanRules wanted) {
        // Khóa trước khi đọc: giá trị cũ trong nhật ký là của lần lưu ngay trước.
        List<String> changes = changes(rules.currentForUpdate(), wanted);
        if (!changes.isEmpty()) {
            rules.update(wanted);
            auditLog.record(AuditAction.UPDATE, "LOAN_RULES", "1", String.join("; ", changes));
        }
        return rules.current();
    }

    private static List<String> changes(LoanRules old, LoanRules wanted) {
        List<String> changes = new ArrayList<>();
        compare(changes, "Số ngày mượn", old.loanDays(), wanted.loanDays());
        compare(
                changes,
                "Sách tối đa (sinh viên)",
                old.maxBooksStudent(),
                wanted.maxBooksStudent());
        compare(
                changes,
                "Sách tối đa (giảng viên)",
                old.maxBooksLecturer(),
                wanted.maxBooksLecturer());
        compare(changes, "Phạt mỗi ngày", old.finePerDay(), wanted.finePerDay());
        compare(
                changes,
                "Tỷ lệ phạt hỏng",
                plain(old.damageFineRate()),
                plain(wanted.damageFineRate()));
        compare(changes, "Tỷ lệ phạt mất", plain(old.lostFineRate()), plain(wanted.lostFineRate()));
        compare(changes, "Số ngày giữ sách", old.holdDays(), wanted.holdDays());
        compare(changes, "Số lần gia hạn", old.maxRenewals(), wanted.maxRenewals());
        return changes;
    }

    private static void compare(List<String> changes, String label, Object old, Object wanted) {
        if (!Objects.equals(old, wanted)) {
            changes.add(label + ": " + old + " → " + wanted);
        }
    }

    // CSDL trả 0.500, người dùng gửi 0.5: cùng một giá trị.
    private static String plain(BigDecimal rate) {
        return rate.stripTrailingZeros().toPlainString();
    }
}
