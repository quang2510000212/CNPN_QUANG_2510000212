import { apiClient } from './apiClient';

export function fetchCurrentAccount({ signal } = {}) {
  return apiClient.get('/me', { signal });
}
