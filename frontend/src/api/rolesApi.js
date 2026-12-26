import { apiClient } from './apiClient';

export function fetchRoles({ signal } = {}) {
  return apiClient.get('/roles', { signal });
}

export function createRole({ name, description }) {
  return apiClient.post('/roles', { name, description });
}

export function updateRole(name, { description }) {
  return apiClient.put(`/roles/${encodeURIComponent(name)}`, { description });
}

export function deleteRole(name) {
  return apiClient.del(`/roles/${encodeURIComponent(name)}`);
}

export function fetchPermissions({ signal } = {}) {
  return apiClient.get('/permissions', { signal });
}

export function fetchRolePermissions({ signal } = {}) {
  return apiClient.get('/role-permissions', { signal });
}

export function updateRolePermissions(roleName, permissionCodes) {
  return apiClient.put(`/roles/${encodeURIComponent(roleName)}/permissions`, {
    permissionCodes,
  });
}
