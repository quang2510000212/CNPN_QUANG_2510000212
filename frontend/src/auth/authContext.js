import { createContext, useContext } from 'react';

export const GUEST_AUTH_STATE = Object.freeze({
  isAuthenticated: false,
  user: null,
  permissions: [],
  login: null,
  register: null,
  logout: null,
});

export const AuthContext = createContext(GUEST_AUTH_STATE);

export function useAuth() {
  return useContext(AuthContext);
}

export function usePermission(permissionCode) {
  const { isAuthenticated, permissions } = useAuth();
  if (!isAuthenticated || !permissionCode) {
    return false;
  }
  return permissions.includes(permissionCode);
}
