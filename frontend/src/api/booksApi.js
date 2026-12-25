import { apiClient } from './apiClient';
import { buildQueryString } from './queryString';

export function buildBookFilterParams(filters = {}) {
  const trimmedKeyword = typeof filters.q === 'string' ? filters.q.trim() : '';
  return {
    q: trimmedKeyword || undefined,
    categoryId: filters.categoryId,
    authorId: filters.authorId,
    publisherId: filters.publisherId,
    yearFrom: filters.yearFrom ?? undefined,
    yearTo: filters.yearTo ?? undefined,
    available: filters.availableOnly ? true : undefined,
  };
}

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

export function createBook(payload) {
  return apiClient.post('/books', payload);
}

export function updateBook(id, payload) {
  return apiClient.put(`/books/${encodeURIComponent(id)}`, payload);
}

export function deleteBook(id) {
  return apiClient.del(`/books/${encodeURIComponent(id)}`);
}

export function uploadBookCover(id, file) {
  const formData = new FormData();
  formData.append('file', file);
  return apiClient.put(`/books/${encodeURIComponent(id)}/cover`, formData);
}

export function fetchBookCopies(bookId, { signal } = {}) {
  return apiClient.get(`/books/${encodeURIComponent(bookId)}/copies`, { signal });
}

export function createBookCopy(bookId, { barcode, shelfLocation }) {
  return apiClient.post(`/books/${encodeURIComponent(bookId)}/copies`, {
    barcode,
    shelfLocation,
  });
}

export function updateBookCopy(copyId, { shelfLocation, status }) {
  return apiClient.put(`/copies/${encodeURIComponent(copyId)}`, {
    shelfLocation,
    status,
  });
}

export function deleteBookCopy(copyId) {
  return apiClient.del(`/copies/${encodeURIComponent(copyId)}`);
}

export function exportBooks(filters, { signal } = {}) {
  const params = buildBookFilterParams(filters);
  return apiClient.download(`/books/export${buildQueryString(params)}`, {
    fallbackFilename: 'danh-sach-sach.xlsx',
    signal,
  });
}

export function downloadBooksImportTemplate({ signal } = {}) {
  return apiClient.download('/books/import-template', {
    fallbackFilename: 'mau-import-sach.xlsx',
    signal,
  });
}

export function importBooks(file, { skipInvalidRows = false, signal } = {}) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('skipInvalidRows', String(Boolean(skipInvalidRows)));
  return apiClient.post('/books/import', formData, { signal });
}

/** Gợi ý cho người đang đăng nhập (FR-17); limit mặc định 8. Khách không gọi. */
export function fetchRecommendations({ limit, signal } = {}) {
  return apiClient.get(`/me/recommendations${buildQueryString({ limit })}`, { signal });
}
