import { apiClient } from './apiClient';
import { buildQueryString } from './queryString';

/** Lọc: q, categoryId, authorId, publisherId, yearFrom, yearTo, available; page từ 0, size, sort. */
export function fetchBooks(params, { signal } = {}) {
  return apiClient.get(`/books${buildQueryString(params)}`, { signal });
}

export function fetchBook(id, { signal } = {}) {
  return apiClient.get(`/books/${encodeURIComponent(id)}`, { signal });
}
