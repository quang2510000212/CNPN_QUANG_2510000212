package vn.library.audit;

/** Hành động ghi nhật ký (FR-10), đúng giá trị CHECK của bảng. */
public enum AuditAction {
    CREATE,
    UPDATE,
    DELETE,
    PERMISSION_CHANGE
}
