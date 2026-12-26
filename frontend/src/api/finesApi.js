import { apiClient } from './apiClient';
import { buildQueryString } from './queryString';

/** Lọc: status (UNPAID, PAID), readerQuery; page từ 0, size. */
export function fetchFines(params, { signal } = {}) {
  return apiClient.get(`/fines${buildQueryString(params)}`, { signal });
}

export function payFine(id) {
  return apiClient.post(`/fines/${encodeURIComponent(id)}/pay`);
}

export function downloadFineReceipt(id, { signal } = {}) {
  return apiClient.download(`/fines/${encodeURIComponent(id)}/receipt`, {
    fallbackFilename: `bien-nhan-${id}.pdf`,
    signal,
  });
}
