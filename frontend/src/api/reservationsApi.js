import { apiClient } from './apiClient';
import { buildQueryString } from './queryString';

/** Đặt trước của tôi, mới nhất trước; page từ 0, size (FR-30). */
export function fetchMyReservations(params, { signal } = {}) {
  return apiClient.get(`/me/reservations${buildQueryString(params)}`, { signal });
}

/** Từ chối: 400 RESERVE_NOT_ALLOWED, mọi lý do nằm ở errors. */
export function createReservation(bookId) {
  return apiClient.post('/me/reservations', { bookId });
}

/** Không còn hiệu lực: 400 RESERVATION_NOT_ACTIVE. */
export function cancelMyReservation(id) {
  return apiClient.post(`/me/reservations/${encodeURIComponent(id)}/cancel`);
}

/** Trả { eligible, reasons: [{ code, message }], activeReservation }. */
export function fetchReservationEligibility(bookId, { signal } = {}) {
  return apiClient.get(`/books/${encodeURIComponent(bookId)}/reservation-eligibility`, { signal });
}
