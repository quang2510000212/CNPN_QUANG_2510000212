import { apiClient } from './apiClient';

export function fetchCurrentAccount({ signal } = {}) {
  return apiClient.get('/me', { signal });
}

export function updateMyProfile({ fullName, phone } = {}) {
  const trimmedFullName = typeof fullName === 'string' ? fullName.trim() : '';
  const trimmedPhone = typeof phone === 'string' ? phone.trim() : '';

  return apiClient.put('/me/profile', {
    fullName: trimmedFullName,
    phone: trimmedPhone || null,
  });
}
