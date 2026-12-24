import { apiClient } from './apiClient';
import { buildQueryString } from './queryString';

/** Lọc: q, type, status; page từ 0, size, sort (cardNumber, fullName, cardExpiryDate). */
export function fetchReaders(params, { signal } = {}) {
  return apiClient.get(`/readers${buildQueryString(params)}`, { signal });
}

export function fetchReader(id, { signal } = {}) {
  return apiClient.get(`/readers/${encodeURIComponent(id)}`, { signal });
}

export function createReader(payload) {
  return apiClient.post('/readers', payload);
}

export function updateReader(id, payload) {
  return apiClient.put(`/readers/${encodeURIComponent(id)}`, payload);
}

export function extendReaderCard(id, payload) {
  return apiClient.post(`/readers/${encodeURIComponent(id)}/extend-card`, payload);
}

export function updateReaderStatus(id, payload) {
  return apiClient.put(`/readers/${encodeURIComponent(id)}/status`, payload);
}
