import Keycloak from 'keycloak-js';
import { ApiError, NETWORK_ERROR_MESSAGE } from '../api/apiClient';

export const DEFAULT_KEYCLOAK_URL = 'http://localhost:8080';
export const DEFAULT_KEYCLOAK_REALM = 'library';
export const DEFAULT_KEYCLOAK_CLIENT_ID = 'library-web';

export const DEFAULT_PROBE_TIMEOUT_MS = 5000;
export const DEFAULT_INIT_TIMEOUT_MS = 10000;
export const DEFAULT_TOKEN_MIN_VALIDITY_SECONDS = 30;
export const DEFAULT_AUTH_LOOP_WINDOW_MS = 30000;

export const AUTH_401_REDIRECT_STORAGE_KEY = 'library_auth_401_redirect_at';

function stripTrailingSlash(url) {
  return String(url || '').replace(/\/+$/, '');
}

export function getKeycloakConfig(env = import.meta.env) {
  return {
    url: env?.VITE_KEYCLOAK_URL || DEFAULT_KEYCLOAK_URL,
    realm: env?.VITE_KEYCLOAK_REALM || DEFAULT_KEYCLOAK_REALM,
    clientId: env?.VITE_KEYCLOAK_CLIENT_ID || DEFAULT_KEYCLOAK_CLIENT_ID,
  };
}

export function buildOpenIdConfigUrl(config) {
  const baseUrl = stripTrailingSlash(config.url);
  return `${baseUrl}/realms/${encodeURIComponent(config.realm)}/.well-known/openid-configuration`;
}

async function probeKeycloak(config, { fetchImpl, timeoutMs }) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetchImpl(buildOpenIdConfigUrl(config), {
      method: 'GET',
      signal: controller.signal,
    });
    if (!response || !response.ok) {
      throw new Error(`Keycloak unavailable (${response?.status ?? 'unknown'})`);
    }
  } finally {
    clearTimeout(timeoutId);
  }
}

function runWithTimeout(promise, timeoutMs, timeoutMessage) {
  let timeoutId;
  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error(timeoutMessage));
    }, timeoutMs);
  });

  // Prevent unhandled rejection if the underlying promise settles after timeout.
  promise.catch(() => {});

  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timeoutId);
  });
}

// Keycloak trả 400 khi refresh token hết hạn hoặc phiên đã đóng. Lỗi mạng, 5xx thì phiên vẫn còn.
function isSessionEnded(instance, error) {
  return error?.response?.status === 400 || !instance.authenticated;
}

function getSafeStorage(getStorage) {
  try {
    return getStorage();
  } catch {
    return null;
  }
}

export function createKeycloakService({
  config = null,
  createKeycloak = (cfg) => new Keycloak(cfg),
  fetchImpl = (...args) => globalThis.fetch(...args),
  probeTimeoutMs = DEFAULT_PROBE_TIMEOUT_MS,
  initTimeoutMs = DEFAULT_INIT_TIMEOUT_MS,
  minTokenValiditySeconds = DEFAULT_TOKEN_MIN_VALIDITY_SECONDS,
  authLoopWindowMs = DEFAULT_AUTH_LOOP_WINDOW_MS,
  getStorage = () => globalThis.sessionStorage,
  getLocation = () => window.location,
  now = () => Date.now(),
} = {}) {
  let keycloak = null;
  let initPromise = null;
  let initAttempt = 0;
  let hasAuthenticatedSession = false;
  let pendingNormalRefresh = null;
  let pendingForcedRefresh = null;
  let isRedirectingToLogin = false;

  function readLast401RedirectAt() {
    const storage = getSafeStorage(getStorage);
    if (!storage) {
      return null;
    }
    try {
      const raw = storage.getItem(AUTH_401_REDIRECT_STORAGE_KEY);
      if (!raw) {
        return null;
      }
      const parsed = Number(raw);
      return Number.isFinite(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  function writeLast401RedirectAt(timestamp) {
    const storage = getSafeStorage(getStorage);
    if (!storage) {
      return;
    }
    try {
      storage.setItem(AUTH_401_REDIRECT_STORAGE_KEY, String(timestamp));
    } catch {
      // Ignore storage write restrictions (e.g. private browsing).
    }
  }

  function clearAuthLoopGuard() {
    const storage = getSafeStorage(getStorage);
    if (!storage) {
      return;
    }
    try {
      storage.removeItem(AUTH_401_REDIRECT_STORAGE_KEY);
    } catch {
      // Ignore storage restrictions.
    }
  }

  function redirectToLoginOnce() {
    if (!keycloak || isRedirectingToLogin) {
      return Promise.resolve();
    }
    isRedirectingToLogin = true;
    const redirectUri = getLocation().href;
    return Promise.resolve(keycloak.login({ redirectUri })).catch((error) => {
      isRedirectingToLogin = false;
      throw error;
    });
  }

  /** Chỉ rời trang khi phiên thật sự hết; mất kết nối tạm thời thì để trang tự hiện "Thử lại". */
  function handleRefreshFailure(instance, error) {
    if (!isSessionEnded(instance, error)) {
      return new ApiError({ status: 0, code: 'NETWORK_ERROR', message: NETWORK_ERROR_MESSAGE });
    }
    void redirectToLoginOnce().catch(() => {});
    return error;
  }

  function init() {
    if (initPromise) {
      return initPromise;
    }

    const attemptId = ++initAttempt;
    const resolvedConfig = config || getKeycloakConfig();

    initPromise = (async () => {
      await probeKeycloak(resolvedConfig, {
        fetchImpl,
        timeoutMs: probeTimeoutMs,
      });

      if (attemptId !== initAttempt) {
        return false;
      }

      const instance = createKeycloak(resolvedConfig);
      const location = getLocation();
      const initOptions = {
        onLoad: 'check-sso',
        pkceMethod: 'S256',
        checkLoginIframe: false,
        silentCheckSsoRedirectUri: `${location.origin}/silent-check-sso.html`,
        silentCheckSsoFallback: false,
        messageReceiveTimeout: Math.min(5000, initTimeoutMs),
      };

      const authenticated = await runWithTimeout(
        Promise.resolve(instance.init(initOptions)),
        initTimeoutMs,
        'Quá thời gian chờ kết nối đến máy chủ xác thực.',
      );

      if (attemptId !== initAttempt) {
        return false;
      }

      keycloak = instance;
      hasAuthenticatedSession = Boolean(authenticated);
      return hasAuthenticatedSession;
    })();

    return initPromise;
  }

  function retryInit() {
    keycloak = null;
    initPromise = null;
    hasAuthenticatedSession = false;
    pendingNormalRefresh = null;
    pendingForcedRefresh = null;
    isRedirectingToLogin = false;
    return init();
  }

  async function getAccessToken() {
    if (!keycloak || !keycloak.authenticated) {
      return null;
    }
    if (pendingForcedRefresh) {
      return pendingForcedRefresh;
    }
    if (!pendingNormalRefresh) {
      const currentInstance = keycloak;
      pendingNormalRefresh = (async () => {
        try {
          const refreshed = await currentInstance.updateToken(minTokenValiditySeconds);
          return {
            refreshed: Boolean(refreshed),
            token: currentInstance.token || null,
          };
        } catch (error) {
          throw handleRefreshFailure(currentInstance, error);
        }
      })().finally(() => {
        pendingNormalRefresh = null;
      });
    }

    const result = await pendingNormalRefresh;
    return result.token;
  }

  async function forceRefreshAccessToken(failedToken = null) {
    if (!keycloak || (!keycloak.authenticated && !hasAuthenticatedSession)) {
      return null;
    }
    if (pendingForcedRefresh) {
      return pendingForcedRefresh;
    }

    const currentInstance = keycloak;
    pendingForcedRefresh = (async () => {
      try {
        if (pendingNormalRefresh) {
          const normalResult = await pendingNormalRefresh;
          const hasNewToken =
            normalResult.refreshed &&
            Boolean(normalResult.token) &&
            (!failedToken || normalResult.token !== failedToken);
          if (hasNewToken) {
            return normalResult.token;
          }
        }

        await currentInstance.updateToken(-1);
        return currentInstance.token || null;
      } catch (error) {
        throw error instanceof ApiError ? error : handleRefreshFailure(currentInstance, error);
      }
    })().finally(() => {
      pendingForcedRefresh = null;
    });

    return pendingForcedRefresh;
  }

  function handleUnauthorized() {
    if (!keycloak || (!keycloak.authenticated && !hasAuthenticatedSession)) {
      return { redirected: false, loopDetected: false };
    }
    if (isRedirectingToLogin) {
      return { redirected: true, loopDetected: false };
    }

    const lastRedirectAt = readLast401RedirectAt();
    const currentTime = now();
    if (lastRedirectAt !== null && currentTime - lastRedirectAt < authLoopWindowMs) {
      return { redirected: false, loopDetected: true };
    }

    writeLast401RedirectAt(currentTime);
    void redirectToLoginOnce().catch(() => {});
    return { redirected: true, loopDetected: false };
  }

  function login() {
    if (!keycloak) {
      return Promise.resolve();
    }
    clearAuthLoopGuard();
    isRedirectingToLogin = false;
    return Promise.resolve(keycloak.login({ redirectUri: getLocation().href }));
  }

  function register() {
    if (!keycloak) {
      return Promise.resolve();
    }
    clearAuthLoopGuard();
    return Promise.resolve(keycloak.register({ redirectUri: getLocation().href }));
  }

  function logout() {
    if (!keycloak) {
      return Promise.resolve();
    }
    hasAuthenticatedSession = false;
    isRedirectingToLogin = false;
    clearAuthLoopGuard();
    return Promise.resolve(keycloak.logout({ redirectUri: `${getLocation().origin}/` }));
  }

  return {
    init,
    retryInit,
    getAccessToken,
    forceRefreshAccessToken,
    handleUnauthorized,
    clearAuthLoopGuard,
    login,
    register,
    logout,
  };
}

export const keycloakService = createKeycloakService();
