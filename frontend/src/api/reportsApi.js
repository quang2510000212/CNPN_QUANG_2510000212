import { apiClient } from './apiClient';
import { buildQueryString } from './queryString';

export function fetchDashboardSummary({ signal } = {}) {
  return apiClient.get('/dashboard/summary', { signal });
}

/** 12 phần tử { month: 'yyyy-MM', count }, cũ trước. */
export function fetchLoansByMonth({ signal } = {}) {
  return apiClient.get('/dashboard/loans-by-month', { signal });
}

export function fetchTopBooks({ signal } = {}) {
  return apiClient.get('/dashboard/top-books', { signal });
}

export function fetchCategoryShare({ signal } = {}) {
  return apiClient.get('/dashboard/category-share', { signal });
}

/** type: loans, overdue, fines; format: pdf, xlsx; from, to (yyyy-MM-dd) bỏ trống với overdue. */
export function downloadReport(type, { format, from, to }, { signal } = {}) {
  return apiClient.download(
    `/reports/${encodeURIComponent(type)}${buildQueryString({ format, from, to })}`,
    { fallbackFilename: `bao-cao-${type}.${format}`, signal },
  );
}
