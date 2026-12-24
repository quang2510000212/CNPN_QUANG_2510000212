import { apiClient } from './apiClient';

export function fetchLoanRules({ signal } = {}) {
  return apiClient.get('/loan-rules', { signal });
}

export function updateLoanRules(payload) {
  return apiClient.put('/loan-rules', payload);
}
