import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchCurrentAccount } from '../api/accountApi';
import { configureApiAuth, resetApiAuth } from '../api/apiClient';
import {
  AUTH_LOOP_ERROR_MESSAGE,
  AUTH_UNAVAILABLE_MESSAGE,
  AuthContext,
  GUEST_AUTH_STATE,
  PERMISSION_REFRESH_MIN_INTERVAL_MS,
} from './authContext';
import { keycloakService as defaultKeycloakService } from './keycloakService';

const EMPTY_PERMISSIONS = Object.freeze([]);

function LiveAuthProvider({ keycloakService = defaultKeycloakService, children }) {
  const [state, setState] = useState({
    isInitializing: true,
    isAuthenticated: false,
    isAuthUnavailable: false,
    authError: null,
    authLoopError: null,
    isLoadingAccount: false,
    accountError: null,
    account: null,
  });

  const isMountedRef = useRef(true);
  const isAuthenticatedRef = useRef(false);
  const authLoopErrorRef = useRef(null);
  const accountRequestRef = useRef(null);
  const accountRequestSeqRef = useRef(0);
  const lastAccountAttemptAtRef = useRef(0);
  const bootstrapRunIdRef = useRef(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    isAuthenticatedRef.current = state.isAuthenticated;
    authLoopErrorRef.current = state.authLoopError;
  }, [state.isAuthenticated, state.authLoopError]);

  const loadAccount = useCallback(async ({ background = false, forceFresh = false } = {}) => {
    if (!forceFresh && accountRequestRef.current) {
      return accountRequestRef.current;
    }

    const requestSeq = ++accountRequestSeqRef.current;

    if (!background && isMountedRef.current) {
      setState((prev) => ({
        ...prev,
        isLoadingAccount: prev.account === null,
        accountError: null,
      }));
    }

    lastAccountAttemptAtRef.current = Date.now();

    const requestPromise = (async () => {
      try {
        const data = await fetchCurrentAccount();
        if (isMountedRef.current && accountRequestSeqRef.current === requestSeq) {
          setState((prev) => ({
            ...prev,
            account: data,
            isLoadingAccount: false,
            accountError: null,
            authLoopError: null,
          }));
        }
        return data;
      } catch (error) {
        if (isMountedRef.current && accountRequestSeqRef.current === requestSeq) {
          setState((prev) => {
            if (background && prev.account !== null) {
              return prev;
            }
            return {
              ...prev,
              isLoadingAccount: false,
              accountError: error,
            };
          });
        }
        return null;
      } finally {
        if (accountRequestRef.current === requestPromise) {
          accountRequestRef.current = null;
        }
      }
    })();

    accountRequestRef.current = requestPromise;
    return requestPromise;
  }, []);

  const runAuthBootstrap = useCallback(
    (initAction) => {
      const runId = ++bootstrapRunIdRef.current;

      initAction()
        .then((authenticated) => {
          if (!isMountedRef.current || bootstrapRunIdRef.current !== runId) {
            return;
          }
          if (authenticated) {
            setState((prev) => ({
              ...prev,
              isInitializing: false,
              isAuthenticated: true,
              isAuthUnavailable: false,
              authError: null,
              isLoadingAccount: true,
              accountError: null,
            }));
            void loadAccount({ background: false });
          } else {
            setState((prev) => ({
              ...prev,
              isInitializing: false,
              isAuthenticated: false,
              isAuthUnavailable: false,
              authError: null,
              isLoadingAccount: false,
            }));
          }
        })
        .catch(() => {
          if (!isMountedRef.current || bootstrapRunIdRef.current !== runId) {
            return;
          }
          setState((prev) => ({
            ...prev,
            isInitializing: false,
            isAuthenticated: false,
            isAuthUnavailable: true,
            authError: AUTH_UNAVAILABLE_MESSAGE,
            isLoadingAccount: false,
          }));
        });
    },
    [loadAccount],
  );

  useEffect(() => {
    const handleUnauthorized = () => {
      const result = keycloakService.handleUnauthorized();
      if (result.loopDetected && isMountedRef.current) {
        setState((prev) => ({
          ...prev,
          authLoopError: AUTH_LOOP_ERROR_MESSAGE,
        }));
      }
    };

    configureApiAuth({
      getAccessToken: () => keycloakService.getAccessToken(),
      refreshAccessToken: (failedToken) => keycloakService.forceRefreshAccessToken(failedToken),
      onUnauthorized: handleUnauthorized,
      onAuthorizedResponse: () => keycloakService.clearAuthLoopGuard(),
    });

    return () => {
      resetApiAuth();
    };
  }, [keycloakService]);

  useEffect(() => {
    runAuthBootstrap(() => keycloakService.init());
    return () => {
      bootstrapRunIdRef.current += 1;
    };
  }, [keycloakService, runAuthBootstrap]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') {
        return;
      }
      if (!isAuthenticatedRef.current || authLoopErrorRef.current) {
        return;
      }
      if (Date.now() - lastAccountAttemptAtRef.current < PERMISSION_REFRESH_MIN_INTERVAL_MS) {
        return;
      }
      void loadAccount({ background: true });
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [loadAccount]);

  const retryAuth = useCallback(() => {
    setState((prev) => ({
      ...prev,
      isInitializing: true,
      isAuthUnavailable: false,
      authError: null,
    }));
    runAuthBootstrap(() => keycloakService.retryInit());
  }, [keycloakService, runAuthBootstrap]);

  const reloadAccount = useCallback(() => {
    return loadAccount({ background: false });
  }, [loadAccount]);

  const refreshPermissions = useCallback(() => {
    return loadAccount({ background: true, forceFresh: true });
  }, [loadAccount]);

  const retryAfterAuthLoop = useCallback(() => {
    keycloakService.clearAuthLoopGuard();
    setState((prev) => ({
      ...prev,
      authLoopError: null,
      accountError: null,
    }));
    if (isAuthenticatedRef.current) {
      void loadAccount({ background: false });
    }
  }, [keycloakService, loadAccount]);

  const login = useCallback(() => {
    void keycloakService.login().catch(() => {});
  }, [keycloakService]);

  const register = useCallback(() => {
    void keycloakService.register().catch(() => {});
  }, [keycloakService]);

  const logout = useCallback(() => {
    void keycloakService.logout().catch(() => {});
  }, [keycloakService]);

  const canUseAuthActions = !state.isInitializing && !state.isAuthUnavailable;

  const contextValue = useMemo(() => {
    const user = state.account
      ? {
          id: state.account.id,
          username: state.account.username,
          email: state.account.email,
          fullName: state.account.fullName,
          roles: Array.isArray(state.account.roles) ? state.account.roles : [],
        }
      : null;

    return {
      isInitializing: state.isInitializing,
      isAuthenticated: state.isAuthenticated,
      isAuthUnavailable: state.isAuthUnavailable,
      authError: state.authError,
      authLoopError: state.authLoopError,
      isLoadingAccount: state.isLoadingAccount,
      accountError: state.accountError,
      account: state.account,
      user,
      permissions: Array.isArray(state.account?.permissions)
        ? state.account.permissions
        : EMPTY_PERMISSIONS,
      login: canUseAuthActions ? login : null,
      register: canUseAuthActions ? register : null,
      logout: canUseAuthActions && state.isAuthenticated ? logout : null,
      retryAuth,
      reloadAccount,
      refreshPermissions,
      retryAfterAuthLoop,
    };
  }, [
    state,
    canUseAuthActions,
    login,
    register,
    logout,
    retryAuth,
    reloadAccount,
    refreshPermissions,
    retryAfterAuthLoop,
  ]);

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
}

export function AuthProvider({ value, keycloakService, children }) {
  if (value !== undefined) {
    const mergedValue = { ...GUEST_AUTH_STATE, ...value };
    return <AuthContext.Provider value={mergedValue}>{children}</AuthContext.Provider>;
  }
  return <LiveAuthProvider keycloakService={keycloakService}>{children}</LiveAuthProvider>;
}
