import { formatDateTimeVn } from './formatters';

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
