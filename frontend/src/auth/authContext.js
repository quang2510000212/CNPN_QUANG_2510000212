import { createContext, useContext } from 'react';

export const PERMISSION_REFRESH_MIN_INTERVAL_MS = 30000;

export const AUTH_UNAVAILABLE_MESSAGE =
  'Không thể kết nối đến máy chủ xác thực. Bạn vẫn có thể sử dụng các chức năng công khai.';

export const AUTH_LOOP_ERROR_MESSAGE =
  'Phiên đăng nhập không được máy chủ chấp nhận. Vui lòng thử lại sau.';

export const GUEST_AUTH_STATE = Object.freeze({
  isInitializing: false,
  isAuthenticated: false,
  isAuthUnavailable: false,
  authError: null,
  authLoopError: null,
  isLoadingAccount: false,
  accountError: null,
  account: null,
  user: null,
  permissions: [],
  login: null,
  register: null,
  logout: null,
  retryAuth: null,
  reloadAccount: null,
  refreshPermissions: null,
  retryAfterAuthLoop: null,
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
  if (Array.isArray(permissionCode)) {
    return permissionCode.some((code) => permissions.includes(code));
  }
  return permissions.includes(permissionCode);
}

export function useCurrentAccount() {
  const { account, isLoadingAccount, accountError, reloadAccount } = useAuth();
  return {
    account,
    isLoading: isLoadingAccount,
    error: accountError,
    reload: reloadAccount,
  };
}
