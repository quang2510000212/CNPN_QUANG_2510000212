package vn.library.audit;

/** Hành động ghi nhật ký (FR-10), đúng giá trị CHECK của bảng. */
public enum AuditAction {
    LOGIN,
    LOGIN_ERROR,
    CREATE,
    UPDATE,
    DELETE,
    BORROW,
    RETURN,
    RENEW,
    RESERVE,
    CANCEL,
    PAY_FINE,
    PERMISSION_CHANGE,
    IMPORT,
    RESET_PASSWORD
}
