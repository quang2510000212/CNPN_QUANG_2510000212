import { formatDateTimeVn } from './formatters';

/** Nhãn, màu và đích điều hướng cho từng loại thông báo; loại lạ coi như SYSTEM (FR-41, SCR-05). */
export const NOTIFICATION_TYPE_META = {
  DUE_SOON: {
    label: 'Sắp đến hạn',
    color: 'warning',
    iconKey: 'dueSoon',
    targetPath: '/sach-cua-toi',
  },
  OVERDUE: {
    label: 'Quá hạn',
    color: 'error',
    iconKey: 'overdue',
    targetPath: '/sach-cua-toi',
  },
  RESERVATION_READY: {
    label: 'Sách đặt trước đã sẵn sàng',
    color: 'success',
    iconKey: 'reservationReady',
    targetPath: '/sach-cua-toi',
  },
  SYSTEM: {
    label: 'Hệ thống',
    color: 'processing',
    iconKey: 'system',
    targetPath: null,
  },
};

export function getNotificationTypeMeta(type) {
  if (typeof type === 'string' && Object.hasOwn(NOTIFICATION_TYPE_META, type)) {
    return NOTIFICATION_TYPE_META[type];
  }
  return NOTIFICATION_TYPE_META.SYSTEM;
}

/** Thời điểm ISO 8601 → "dd/MM/yyyy HH:mm" theo giờ Việt Nam (FR-40, SCR-05). */
export function formatNotificationTime(isoDateTime) {
  if (!isoDateTime) {
    return '—';
  }
  const date = new Date(isoDateTime);
  if (Number.isNaN(date.getTime())) {
    return String(isoDateTime);
  }
  return formatDateTimeVn(isoDateTime).slice(0, 16);
}

/** Ghép nguyên văn message và mọi phần tử errors từ phản hồi lỗi server. */
export function formatNotificationApiError(
  error,
  fallbackMessage = 'Đã xảy ra lỗi. Vui lòng thử lại.',
) {
  const hasMainMessage = typeof error?.message === 'string' && error.message.trim().length > 0;
  const mainMessage = hasMainMessage ? error.message : fallbackMessage;
  const detailMessages = Array.isArray(error?.errors)
    ? error.errors
        .map((item) => {
          const itemMessage = item?.message;
          return typeof itemMessage === 'string' && itemMessage.trim().length > 0
            ? itemMessage
            : null;
        })
        .filter(Boolean)
    : [];

  if (detailMessages.length === 0) {
    return mainMessage;
  }
  return `${mainMessage}: ${detailMessages.join('; ')}`;
}

/** Chuẩn hóa lỗi tải API để ApiErrorState hiển thị đủ message và errors (giữ nguyên 403). */
export function toDisplayNotificationApiError(error, fallbackMessage) {
  if (!error || error.status === 403) {
    return error;
  }
  return {
    ...error,
    message: formatNotificationApiError(error, fallbackMessage),
  };
}

/** Nhãn trợ năng cho nút chuông thông báo nêu rõ số chưa đọc (FR-40). */
export function getNotificationBellAriaLabel(unreadCount) {
  if (typeof unreadCount === 'number' && unreadCount > 0) {
    return `Thông báo, ${unreadCount} chưa đọc`;
  }
  return 'Thông báo';
}
