export const MAX_REPORT_PERIOD_DAYS = 366;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const REPORT_DEFINITIONS = [
  {
    type: 'loans',
    title: 'Mượn trả theo kỳ',
    description: 'Thống kê phiếu mượn và lượt trả sách trong khoảng thời gian đã chọn.',
    requiresPeriod: true,
  },
  {
    type: 'overdue',
    title: 'Quá hạn hiện tại',
    description: 'Danh sách lượt mượn đang quá hạn tại thời điểm xuất báo cáo (không cần chọn kỳ).',
    requiresPeriod: false,
  },
  {
    type: 'fines',
    title: 'Tiền phạt theo kỳ',
    description: 'Thống kê các khoản phạt phát sinh và đã thu trong khoảng thời gian đã chọn.',
    requiresPeriod: true,
  },
];

function parseUtcDateMs(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

/** Đếm số ngày tính cả hai đầu dựa trên lịch UTC để tránh lệch múi giờ hoặc giờ mùa hè. */
export function countInclusiveDays(fromIso, toIso) {
  const diffDays = Math.round((parseUtcDateMs(toIso) - parseUtcDateMs(fromIso)) / MS_PER_DAY);
  return diffDays + 1;
}

/** Kiểm tra kỳ báo cáo (FR-38): đủ ngày đầu/cuối và tối đa 366 ngày tính cả hai đầu. */
export function validateReportPeriod(range) {
  const start = Array.isArray(range) ? range[0] : null;
  const end = Array.isArray(range) ? range[1] : null;

  if (!start || !end || !start.isValid?.() || !end.isValid?.()) {
    return { valid: false, from: null, to: null, error: 'Vui lòng chọn kỳ báo cáo' };
  }

  const from = start.format('YYYY-MM-DD');
  const to = end.format('YYYY-MM-DD');
  const inclusiveDays = countInclusiveDays(from, to);

  if (inclusiveDays < 1) {
    return { valid: false, from: null, to: null, error: 'Từ ngày không được sau đến ngày' };
  }

  if (inclusiveDays > MAX_REPORT_PERIOD_DAYS) {
    return { valid: false, from: null, to: null, error: 'Kỳ báo cáo tối đa 366 ngày' };
  }

  return { valid: true, from, to, error: null };
}
