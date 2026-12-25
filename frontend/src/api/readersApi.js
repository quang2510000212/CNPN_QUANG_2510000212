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

function buildReaderFilterParams(filters = {}) {
  const safeFilters = filters || {};
  const trimmedKeyword = typeof safeFilters.q === 'string' ? safeFilters.q.trim() : '';
  return {
    q: trimmedKeyword || undefined,
    type: safeFilters.type || undefined,
    status: safeFilters.status || undefined,
  };
}

export function exportReaders(filters, { signal } = {}) {
  const params = buildReaderFilterParams(filters);
  return apiClient.download(`/readers/export${buildQueryString(params)}`, {
    fallbackFilename: 'danh-sach-doc-gia.xlsx',
    signal,
  });
}
