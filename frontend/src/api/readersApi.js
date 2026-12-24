import { apiClient } from './apiClient';
import { buildQueryString } from './queryString';

/** Lọc: q, type, status; page từ 0, size, sort (cardNumber, fullName, cardExpiryDate). */
export function fetchReaders(params, { signal } = {}) {
  return apiClient.get(`/readers${buildQueryString(params)}`, { signal });
}

export function fetchReader(id, { signal } = {}) {
  return apiClient.get(`/readers/${encodeURIComponent(id)}`, { signal });
}
