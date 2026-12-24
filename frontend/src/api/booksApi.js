import { apiClient } from './apiClient';
import { buildQueryString } from './queryString';

/** Lọc: q, categoryId, authorId, publisherId, yearFrom, yearTo, available; page từ 0, size, sort. */
export function fetchBooks(params, { signal } = {}) {
  return apiClient.get(`/books${buildQueryString(params)}`, { signal });
}

export function fetchBook(id, { signal } = {}) {
  return apiClient.get(`/books/${encodeURIComponent(id)}`, { signal });
}

/** Sách tương tự cùng thể loại hoặc tác giả (FR-16); tham số limit mặc định 8, tối đa 20. */
export function fetchSimilarBooks(id, params, { signal } = {}) {
  const query = buildQueryString(params);
  return apiClient.get(`/books/${encodeURIComponent(id)}/similar${query}`, { signal });
}
