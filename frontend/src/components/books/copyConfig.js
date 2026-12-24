export const COPY_STATUS = {
  AVAILABLE: 'AVAILABLE',
  BORROWED: 'BORROWED',
  RESERVED: 'RESERVED',
  DAMAGED: 'DAMAGED',
  LOST: 'LOST',
};

export const COPY_STATUS_META = {
  [COPY_STATUS.AVAILABLE]: { label: 'Sẵn sàng', color: 'success' },
  [COPY_STATUS.BORROWED]: { label: 'Đang mượn', color: 'processing' },
  [COPY_STATUS.RESERVED]: { label: 'Đã đặt trước', color: 'warning' },
  [COPY_STATUS.DAMAGED]: { label: 'Hư hỏng', color: 'volcano' },
  [COPY_STATUS.LOST]: { label: 'Mất', color: 'error' },
};

export const LOCKED_COPY_STATUSES = new Set([COPY_STATUS.BORROWED, COPY_STATUS.RESERVED]);

export const EDITABLE_COPY_STATUS_OPTIONS = [
  { value: COPY_STATUS.AVAILABLE, label: COPY_STATUS_META[COPY_STATUS.AVAILABLE].label },
  { value: COPY_STATUS.DAMAGED, label: COPY_STATUS_META[COPY_STATUS.DAMAGED].label },
  { value: COPY_STATUS.LOST, label: COPY_STATUS_META[COPY_STATUS.LOST].label },
];

export const ALL_COPY_STATUS_OPTIONS = Object.entries(COPY_STATUS_META).map(([value, meta]) => ({
  value,
  label: meta.label,
}));

export function getCopyStatusMeta(status) {
  return COPY_STATUS_META[status] || { label: status || '—', color: 'default' };
}

export function isCopyStatusLocked(status) {
  return LOCKED_COPY_STATUSES.has(status);
}
