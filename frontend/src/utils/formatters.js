const VIETNAM_TIME_ZONE = 'Asia/Ho_Chi_Minh';

const dateTimeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: VIETNAM_TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/** 30000 → "30.000 đ" (thiết kế giao diện mục 1). */
export function formatCurrencyVn(amount) {
  return `${Number(amount).toLocaleString('vi-VN')} đ`;
}

/** Thời điểm ISO 8601 → "15/01/2027 09:30:00" theo giờ Việt Nam. Ngày không có giờ: dùng formatDateVn. */
export function formatDateTimeVn(isoDateTime) {
  return dateTimeFormat.format(new Date(isoDateTime)).replace(',', '');
}
