/** Nhãn tiếng Việt của mượn, trả, phạt, đặt trước; dùng chung cho SCR-06, SCR-10 đến SCR-13. */
export const LOAN_STATUS_META = {
  OPEN: { label: 'Đang mượn', color: 'processing' },
  RETURNED: { label: 'Đã trả', color: 'success' },
};

export const RETURN_CONDITION_META = {
  GOOD: { label: 'Bình thường', color: 'success' },
  DAMAGED: { label: 'Hư hỏng', color: 'warning' },
  LOST: { label: 'Mất', color: 'error' },
};

export const FINE_TYPE_LABELS = {
  LATE: 'Trả trễ',
  DAMAGED: 'Hư hỏng',
  LOST: 'Làm mất',
};

export const FINE_STATUS_META = {
  UNPAID: { label: 'Chưa đóng', color: 'error' },
  PAID: { label: 'Đã đóng', color: 'success' },
};

export const RESERVATION_STATUS_META = {
  WAITING: { label: 'Đang chờ', color: 'processing' },
  READY: { label: 'Sẵn sàng', color: 'success' },
  FULFILLED: { label: 'Đã nhận', color: 'default' },
  CANCELLED: { label: 'Đã hủy', color: 'default' },
  EXPIRED: { label: 'Hết hạn', color: 'warning' },
};

export function toLabelOptions(metaByValue) {
  return Object.entries(metaByValue).map(([value, meta]) => ({ value, label: meta.label }));
}
