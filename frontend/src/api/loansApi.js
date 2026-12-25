import { apiClient } from './apiClient';
import { buildQueryString } from './queryString';

/** Thông tin độc giả, đủ điều kiện mượn hay không và mọi lý do (FR-25). Thẻ không có: 404. */
export function fetchLoanEligibility(cardNumber, { signal } = {}) {
  return apiClient.get(`/loans/eligibility${buildQueryString({ cardNumber })}`, { signal });
}

export function createLoan({ cardNumber, barcodes }) {
  return apiClient.post('/loans', { cardNumber, barcodes });
}

/** Lọc: readerQuery, status (OPEN, RETURNED), overdue; page từ 0, size. */
export function fetchLoans(params, { signal } = {}) {
  return apiClient.get(`/loans${buildQueryString(params)}`, { signal });
}

export function fetchLoan(id, { signal } = {}) {
  return apiClient.get(`/loans/${encodeURIComponent(id)}`, { signal });
}

function buildLoanFilterParams(filters = {}) {
  const safeFilters = filters || {};
  const trimmedReaderQuery =
    typeof safeFilters.readerQuery === 'string' ? safeFilters.readerQuery.trim() : '';
  return {
    readerQuery: trimmedReaderQuery || undefined,
    status: safeFilters.status || undefined,
    overdue: safeFilters.overdue === true ? true : undefined,
  };
}

/** Xuất Excel danh sách phiếu mượn theo bộ lọc đang áp dụng, không phân trang (FR-39). */
export function exportLoans(filters, { signal } = {}) {
  const params = buildLoanFilterParams(filters);
  return apiClient.download(`/loans/export${buildQueryString(params)}`, {
    fallbackFilename: 'danh-sach-phieu-muon.xlsx',
    signal,
  });
}

/** Lọc: status; page từ 0, size. */
export function fetchReservations(params, { signal } = {}) {
  return apiClient.get(`/reservations${buildQueryString(params)}`, { signal });
}

/** Lượt mượn đang mở của một bản sao (FR-28). Không có: 404. */
export function fetchOpenLoanItem(barcode, { signal } = {}) {
  return apiClient.get(`/loan-items/open${buildQueryString({ barcode })}`, { signal });
}

/** items: [{ loanItemId, condition }], condition là GOOD, DAMAGED hoặc LOST (FR-29). */
export function returnLoanItems(items) {
  return apiClient.post('/returns', { items });
}
