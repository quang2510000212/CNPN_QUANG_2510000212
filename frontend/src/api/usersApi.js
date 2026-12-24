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

export function updateUserEnabled(id, payload) {
  return apiClient.put(`/users/${encodeURIComponent(id)}/enabled`, payload);
}

export function updateUserRoles(id, payload) {
  return apiClient.put(`/users/${encodeURIComponent(id)}/roles`, payload);
}

export function resetUserPassword(id) {
  return apiClient.post(`/users/${encodeURIComponent(id)}/reset-password`);
}
