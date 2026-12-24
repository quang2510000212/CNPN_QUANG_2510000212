/** Đủ 14 hành động nhật ký theo FR-10 với nhãn tiếng Việt hiển thị trên SCR-18. */
export const AUDIT_ACTIONS = [
  { code: 'LOGIN', label: 'Đăng nhập', color: 'blue' },
  { code: 'LOGIN_ERROR', label: 'Đăng nhập thất bại', color: 'error' },
  { code: 'CREATE', label: 'Tạo mới', color: 'success' },
  { code: 'UPDATE', label: 'Cập nhật', color: 'processing' },
  { code: 'DELETE', label: 'Xóa', color: 'error' },
  { code: 'BORROW', label: 'Mượn sách', color: 'geekblue' },
  { code: 'RETURN', label: 'Trả sách', color: 'cyan' },
  { code: 'RENEW', label: 'Gia hạn sách', color: 'purple' },
  { code: 'RESERVE', label: 'Đặt trước', color: 'gold' },
  { code: 'CANCEL', label: 'Hủy đặt trước', color: 'warning' },
  { code: 'PAY_FINE', label: 'Thu tiền phạt', color: 'green' },
  { code: 'PERMISSION_CHANGE', label: 'Thay đổi phân quyền', color: 'magenta' },
  { code: 'IMPORT', label: 'Import dữ liệu', color: 'volcano' },
  { code: 'RESET_PASSWORD', label: 'Đặt lại mật khẩu', color: 'orange' },
];

const AUDIT_ACTION_MAP = new Map(AUDIT_ACTIONS.map((item) => [item.code, item]));

export const AUDIT_ACTION_OPTIONS = AUDIT_ACTIONS.map((item) => ({
  value: item.code,
  label: item.label,
}));

export function getAuditActionLabel(actionCode) {
  if (!actionCode) {
    return '—';
  }
  return AUDIT_ACTION_MAP.get(actionCode)?.label || actionCode;
}

export function getAuditActionColor(actionCode) {
  return AUDIT_ACTION_MAP.get(actionCode)?.color || 'default';
}
