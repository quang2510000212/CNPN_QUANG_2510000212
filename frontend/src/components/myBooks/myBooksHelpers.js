import { formatDateTimeVn } from '../../utils/formatters';

const DUE_SOON_DAYS = 2;

/** Thời điểm ISO 8601 → "dd/MM/yyyy" theo giờ Việt Nam (SCR-06). */
export function formatIsoDateVn(isoDateTime) {
  return formatDateTimeVn(isoDateTime).slice(0, 10);
}

/** Tình trạng lượt mượn từ daysRemaining của server, kèm chữ và màu (SCR-06). */
export function getLoanItemStatusMeta(daysRemaining) {
  if (typeof daysRemaining !== 'number' || Number.isNaN(daysRemaining)) {
    return { label: '—', color: 'default' };
  }
  if (daysRemaining < 0) {
    return { label: `Quá hạn ${Math.abs(daysRemaining)} ngày`, color: 'error' };
  }
  if (daysRemaining <= DUE_SOON_DAYS) {
    return { label: `Còn ${daysRemaining} ngày`, color: 'warning' };
  }
  return { label: `Còn ${daysRemaining} ngày`, color: 'success' };
}
