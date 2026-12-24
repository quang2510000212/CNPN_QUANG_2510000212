import { apiClient } from './apiClient';
import { buildQueryString } from './queryString';

/** Lọc: q, role, enabled; page từ 0, size (FR-08). */
export function fetchUsers(params, { signal } = {}) {
  return apiClient.get(`/users${buildQueryString(params)}`, { signal });
}

export function createUser(payload) {
  return apiClient.post('/users', payload);
}

export function updateUser(id, payload) {
  return apiClient.put(`/users/${encodeURIComponent(id)}`, payload);
}
