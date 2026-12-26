import { apiClient } from './apiClient';
import { buildQueryString } from './queryString';

/** Lọc: username, action, from (yyyy-MM-dd), to (yyyy-MM-dd); page từ 0, size (FR-10). */
export function fetchAuditLogs(params, { signal } = {}) {
  return apiClient.get(`/audit-logs${buildQueryString(params)}`, { signal });
}
