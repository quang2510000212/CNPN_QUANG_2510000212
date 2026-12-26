import { apiClient } from './apiClient';
import { buildQueryString } from './queryString';

/** Thông báo của tôi, mới nhất trước; page từ 0, size (FR-40). */
export function fetchMyNotifications(params, { signal } = {}) {
  return apiClient.get(`/me/notifications${buildQueryString(params)}`, { signal });
}

/** Trả { count }. */
export function fetchUnreadNotificationCount({ signal } = {}) {
  return apiClient.get('/me/notifications/unread-count', { signal });
}

export function markNotificationRead(id) {
  return apiClient.post(`/me/notifications/${encodeURIComponent(id)}/read`);
}

export function markAllNotificationsRead() {
  return apiClient.post('/me/notifications/read-all');
}
