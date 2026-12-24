import { apiClient } from './apiClient';
import { buildQueryString } from './queryString';

/** status: OPEN (đang mượn) hoặc RETURNED (lịch sử); page từ 0, size. */
export function fetchMyLoanItems(params, { signal } = {}) {
  return apiClient.get(`/me/loan-items${buildQueryString(params)}`, { signal });
}

export function renewMyLoanItem(id) {
  return apiClient.post(`/me/loan-items/${encodeURIComponent(id)}/renew`);
}

/** Trang khoản phạt, thêm totalUnpaid. */
export function fetchMyFines(params, { signal } = {}) {
  return apiClient.get(`/me/fines${buildQueryString(params)}`, { signal });
}
