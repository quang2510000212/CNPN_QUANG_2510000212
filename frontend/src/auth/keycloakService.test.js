import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApiClient } from '../api/apiClient';
import {
  AUTH_401_REDIRECT_STORAGE_KEY,
  buildOpenIdConfigUrl,
  createKeycloakService,
} from './keycloakService';

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function createMockKeycloak({ authenticated = false, token = 'access-token-1' } = {}) {
  return {
    authenticated,
    token: authenticated ? token : undefined,
    init: vi.fn().mockResolvedValue(authenticated),
    updateToken: vi.fn().mockResolvedValue(false),
    login: vi.fn().mockResolvedValue(undefined),
    register: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn().mockResolvedValue(undefined),
  };
}

describe('keycloakService', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  // FR-01: thăm dò cấu hình OIDC trước khi init; nếu Keycloak không phản hồi thì không gọi init để tránh chuyển trang tới máy chủ chết.
  it('không gọi keycloak.init khi thăm dò well-known thất bại', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    const createKeycloak = vi.fn();
    const service = createKeycloakService({
      config: { url: 'http://localhost:8080', realm: 'library', clientId: 'library-web' },
      createKeycloak,
      fetchImpl,
    });

    await expect(service.init()).rejects.toThrow('Failed to fetch');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl).toHaveBeenCalledWith(
      buildOpenIdConfigUrl({ url: 'http://localhost:8080', realm: 'library' }),
      expect.objectContaining({ method: 'GET', signal: expect.any(AbortSignal) }),
    );
    expect(createKeycloak).not.toHaveBeenCalled();
  });

  // FR-01: init có timeout tổng để không treo mãi ở trạng thái đang tải khi iframe SSO bị chặn hoặc mạng treo.
  it('từ chối init khi vượt quá timeout tổng và tạo instance Keycloak mới khi thử lại', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    const hangingKeycloak = createMockKeycloak();
    hangingKeycloak.init = vi.fn(() => new Promise(() => {}));

    const healthyKeycloak = createMockKeycloak({ authenticated: true, token: 'tok-fresh' });
    const createKeycloak = vi
      .fn()
      .mockReturnValueOnce(hangingKeycloak)
      .mockReturnValueOnce(healthyKeycloak);

    const service = createKeycloakService({
      config: { url: 'http://localhost:8080', realm: 'library', clientId: 'library-web' },
      createKeycloak,
      fetchImpl,
      initTimeoutMs: 30,
      getLocation: () => ({ origin: 'http://localhost:5173', href: 'http://localhost:5173/' }),
    });

    await expect(service.init()).rejects.toThrow('Quá thời gian chờ');
    expect(createKeycloak).toHaveBeenCalledTimes(1);

    const authenticated = await service.retryInit();

    expect(authenticated).toBe(true);
    expect(createKeycloak).toHaveBeenCalledTimes(2);
    expect(healthyKeycloak.init).toHaveBeenCalledWith(
      expect.objectContaining({
        onLoad: 'check-sso',
        pkceMethod: 'S256',
        checkLoginIframe: false,
        silentCheckSsoRedirectUri: 'http://localhost:5173/silent-check-sso.html',
        silentCheckSsoFallback: false,
      }),
    );
  });

  // FR-01: nhiều lời gọi getAccessToken cùng lúc phải dùng chung một promise làm mới để tránh gửi nhiều yêu cầu refresh token.
  it('dùng chung một promise làm mới khi nhiều lệnh gọi getAccessToken chạy đồng thời', async () => {
    const refreshDeferred = createDeferred();
    const mockKc = createMockKeycloak({ authenticated: true, token: 'tok-old' });
    mockKc.updateToken = vi.fn(() => refreshDeferred.promise);

    const service = createKeycloakService({
      createKeycloak: () => mockKc,
      fetchImpl: vi.fn().mockResolvedValue({ ok: true, status: 200 }),
      getLocation: () => ({ origin: 'http://localhost:5173', href: 'http://localhost:5173/' }),
    });
    await service.init();

    const p1 = service.getAccessToken();
    const p2 = service.getAccessToken();
    const p3 = service.getAccessToken();

    mockKc.token = 'tok-new';
    refreshDeferred.resolve(true);

    const tokens = await Promise.all([p1, p2, p3]);
    expect(tokens).toEqual(['tok-new', 'tok-new', 'tok-new']);
    expect(mockKc.updateToken).toHaveBeenCalledTimes(1);
    expect(mockKc.updateToken).toHaveBeenCalledWith(30);
  });

  // FR-01, FR-04: lệnh buộc làm mới sau 401 không được coi là thỏa mãn bởi lần làm mới thường đang chạy mà không đổi token.
  it('chạy buộc làm mới updateToken(-1) nếu lần làm mới thường đang chạy không đổi token', async () => {
    const normalDeferred = createDeferred();
    const mockKc = createMockKeycloak({ authenticated: true, token: 'tok-stale' });
    mockKc.updateToken = vi.fn((minValidity) => {
      if (minValidity === 30) {
        return normalDeferred.promise;
      }
      mockKc.token = 'tok-forced-new';
      return Promise.resolve(true);
    });

    const service = createKeycloakService({
      createKeycloak: () => mockKc,
      fetchImpl: vi.fn().mockResolvedValue({ ok: true, status: 200 }),
      getLocation: () => ({ origin: 'http://localhost:5173', href: 'http://localhost:5173/' }),
    });
    await service.init();

    const normalPromise = service.getAccessToken();
    const forcedPromise = service.forceRefreshAccessToken('tok-stale');

    // Lần làm mới thường trả false (token chưa hết hạn theo đồng hồ client nên không đổi token).
    normalDeferred.resolve(false);

    const [normalToken, forcedToken] = await Promise.all([normalPromise, forcedPromise]);
    expect(normalToken).toBe('tok-stale');
    expect(forcedToken).toBe('tok-forced-new');
    expect(mockKc.updateToken).toHaveBeenCalledTimes(2);
    expect(mockKc.updateToken).toHaveBeenNthCalledWith(1, 30);
    expect(mockKc.updateToken).toHaveBeenNthCalledWith(2, -1);
  });

  // FR-01, FR-04: nếu lần làm mới thường đang chạy đã đổi sang token mới thì lệnh buộc làm mới tái sử dụng luôn, không gọi thừa.
  it('không gọi updateToken(-1) thừa nếu lần làm mới thường đang chạy đã đổi token mới', async () => {
    const normalDeferred = createDeferred();
    const mockKc = createMockKeycloak({ authenticated: true, token: 'tok-old' });
    mockKc.updateToken = vi.fn(() => normalDeferred.promise);

    const service = createKeycloakService({
      createKeycloak: () => mockKc,
      fetchImpl: vi.fn().mockResolvedValue({ ok: true, status: 200 }),
      getLocation: () => ({ origin: 'http://localhost:5173', href: 'http://localhost:5173/' }),
    });
    await service.init();

    const normalPromise = service.getAccessToken();
    const forcedPromise = service.forceRefreshAccessToken('tok-old');

    mockKc.token = 'tok-refreshed';
    normalDeferred.resolve(true);

    const [normalToken, forcedToken] = await Promise.all([normalPromise, forcedPromise]);
    expect(normalToken).toBe('tok-refreshed');
    expect(forcedToken).toBe('tok-refreshed');
    expect(mockKc.updateToken).toHaveBeenCalledTimes(1);
    expect(mockKc.updateToken).toHaveBeenCalledWith(30);
  });

  // FR-01: không làm mới được token thì gọi login đúng một lần dù nhiều lời gọi đang chờ chung.
  it('gọi login đúng một lần khi làm mới token thất bại với nhiều lời gọi đồng thời', async () => {
    const refreshDeferred = createDeferred();
    const mockKc = createMockKeycloak({ authenticated: true, token: 'tok-expired' });
    mockKc.updateToken = vi.fn(() => refreshDeferred.promise);

    const service = createKeycloakService({
      createKeycloak: () => mockKc,
      fetchImpl: vi.fn().mockResolvedValue({ ok: true, status: 200 }),
      getLocation: () => ({
        origin: 'http://localhost:5173',
        href: 'http://localhost:5173/tai-khoan',
      }),
    });
    await service.init();

    const p1 = service.getAccessToken();
    const p2 = service.getAccessToken();
    refreshDeferred.reject(
      Object.assign(new Error('Refresh failed'), { response: { status: 400 } }),
    );

    await expect(p1).rejects.toThrow('Refresh failed');
    await expect(p2).rejects.toThrow('Refresh failed');
    expect(mockKc.login).toHaveBeenCalledTimes(1);
    expect(mockKc.login).toHaveBeenCalledWith({
      redirectUri: 'http://localhost:5173/tai-khoan',
    });
  });

  // FR-04: chống vòng lặp chuyển hướng 401; chỉ lưu mốc thời gian trong sessionStorage (không bao giờ lưu token).
  it('chặn chuyển trang đăng nhập lặp lại trong 30 giây sau khi đã chuyển vì 401 và không lưu token', async () => {
    let currentTime = 1000000;
    const mockKc1 = createMockKeycloak({ authenticated: true, token: 'secret-jwt-token' });
    const service1 = createKeycloakService({
      createKeycloak: () => mockKc1,
      fetchImpl: vi.fn().mockResolvedValue({ ok: true, status: 200 }),
      getLocation: () => ({
        origin: 'http://localhost:5173',
        href: 'http://localhost:5173/tai-khoan',
      }),
      now: () => currentTime,
    });
    await service1.init();

    const firstResult = service1.handleUnauthorized();
    expect(firstResult).toEqual({ redirected: true, loopDetected: false });
    expect(mockKc1.login).toHaveBeenCalledTimes(1);
    expect(sessionStorage.length).toBe(1);
    expect(sessionStorage.getItem(AUTH_401_REDIRECT_STORAGE_KEY)).toBe(String(currentTime));
    const storedValues = Array.from({ length: sessionStorage.length }, (_, index) =>
      sessionStorage.getItem(sessionStorage.key(index)),
    );
    expect(storedValues).toEqual([String(currentTime)]);

    // Mô phỏng quay lại từ Keycloak sau 5 giây và backend tiếp tục trả 401 (ví dụ lệch issuer).
    currentTime += 5000;
    const mockKc2 = createMockKeycloak({ authenticated: true, token: 'secret-jwt-token-2' });
    const service2 = createKeycloakService({
      createKeycloak: () => mockKc2,
      fetchImpl: vi.fn().mockResolvedValue({ ok: true, status: 200 }),
      getLocation: () => ({
        origin: 'http://localhost:5173',
        href: 'http://localhost:5173/tai-khoan',
      }),
      now: () => currentTime,
    });
    await service2.init();

    const secondResult = service2.handleUnauthorized();
    expect(secondResult).toEqual({ redirected: false, loopDetected: true });
    expect(mockKc2.login).not.toHaveBeenCalled();

    // Sau 31 giây (hết cửa sổ chống lặp), cho phép chuyển đăng nhập lại.
    currentTime += 31000;
    const thirdResult = service2.handleUnauthorized();
    expect(thirdResult).toEqual({ redirected: true, loopDetected: false });
    expect(mockKc2.login).toHaveBeenCalledTimes(1);
  });

  // FR-01: bọc login, register, logout để không truyền nhầm đối tượng sự kiện click và chuyển đúng redirectUri.
  it('bỏ qua tham số sự kiện click ở login, register, logout và dùng đúng redirectUri', async () => {
    const mockKc = createMockKeycloak({ authenticated: true, token: 'tok-1' });
    const service = createKeycloakService({
      createKeycloak: () => mockKc,
      fetchImpl: vi.fn().mockResolvedValue({ ok: true, status: 200 }),
      getLocation: () => ({
        origin: 'http://localhost:5173',
        href: 'http://localhost:5173/tra-cuu?q=java',
      }),
    });
    await service.init();

    const fakeClickEvent = { type: 'click', target: {} };
    await service.login(fakeClickEvent);
    await service.register(fakeClickEvent);
    await service.logout(fakeClickEvent);

    expect(mockKc.login).toHaveBeenCalledWith({
      redirectUri: 'http://localhost:5173/tra-cuu?q=java',
    });
    expect(mockKc.register).toHaveBeenCalledWith({
      redirectUri: 'http://localhost:5173/tra-cuu?q=java',
    });
    expect(mockKc.logout).toHaveBeenCalledWith({
      redirectUri: 'http://localhost:5173/',
    });
  });

  // FR-01, FR-04: khi refresh token hết hạn, keycloak-js đặt authenticated=false rồi reject; đường buộc làm mới sau 401 vẫn phải chuyển đăng nhập đúng một lần.
  it('chuyển đăng nhập đúng một lần khi buộc làm mới sau 401 gặp refresh token hết hạn (authenticated=false)', async () => {
    const mockKc = createMockKeycloak({ authenticated: true, token: 'tok-expired' });
    mockKc.updateToken = vi.fn((minValidity) => {
      if (minValidity === -1) {
        mockKc.authenticated = false;
        mockKc.token = undefined;
        return Promise.reject(new Error('invalid_grant'));
      }
      return Promise.resolve(false);
    });

    const service = createKeycloakService({
      createKeycloak: () => mockKc,
      fetchImpl: vi.fn().mockResolvedValue({ ok: true, status: 200 }),
      getLocation: () => ({
        origin: 'http://localhost:5173',
        href: 'http://localhost:5173/tai-khoan',
      }),
    });
    await service.init();

    const apiFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      headers: new Headers({ 'content-type': 'application/json' }),
      text: async () =>
        JSON.stringify({ status: 401, code: 'UNAUTHENTICATED', message: 'Hết phiên' }),
    });
    const client = createApiClient({
      getAccessToken: () => service.getAccessToken(),
      refreshAccessToken: (failedToken) => service.forceRefreshAccessToken(failedToken),
      onUnauthorized: () => service.handleUnauthorized(),
      fetchImpl: apiFetch,
    });

    await expect(client.get('/me')).rejects.toMatchObject({ status: 401 });
    expect(mockKc.authenticated).toBe(false);
    expect(mockKc.login).toHaveBeenCalledTimes(1);
    expect(mockKc.login).toHaveBeenCalledWith({
      redirectUri: 'http://localhost:5173/tai-khoan',
    });
  });

  // FR-01: mất mạng hoặc Keycloak lỗi tạm thời thì phiên vẫn còn, không được đưa người dùng khỏi trang đang nhập dữ liệu.
  it.each([
    ['trước khi gọi API', new TypeError('Failed to fetch'), 200],
    [
      'sau khi API trả 401',
      Object.assign(new Error('Bad gateway'), { response: { status: 502 } }),
      401,
    ],
  ])(
    'không chuyển sang đăng nhập khi làm mới lỗi tạm thời %s',
    async (_case, failure, apiStatus) => {
      const mockKc = createMockKeycloak({ authenticated: true });
      mockKc.updateToken = vi.fn((minValidity) =>
        apiStatus === 401 && minValidity !== -1 ? Promise.resolve(false) : Promise.reject(failure),
      );
      const service = createKeycloakService({
        createKeycloak: () => mockKc,
        fetchImpl: vi.fn().mockResolvedValue({ ok: true, status: 200 }),
      });
      await service.init();
      const client = createApiClient({
        getAccessToken: () => service.getAccessToken(),
        refreshAccessToken: (failedToken) => service.forceRefreshAccessToken(failedToken),
        onUnauthorized: () => service.handleUnauthorized(),
        fetchImpl: vi
          .fn()
          .mockResolvedValue({ ok: false, status: apiStatus, text: async () => '{}' }),
      });

      await expect(client.get('/me')).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
      expect(mockKc.login).not.toHaveBeenCalled();
    },
  );

  // FR-01: khi người dùng bấm Back từ trang đăng nhập (bfcache), bấm lại nút Đăng nhập vẫn phải hoạt động, không bị cờ chặn.
  it('luôn cho phép gọi login thủ công kể cả sau khi đã từng chuyển sang trang đăng nhập', async () => {
    const mockKc = createMockKeycloak({ authenticated: true, token: 'tok-1' });
    const service = createKeycloakService({
      createKeycloak: () => mockKc,
      fetchImpl: vi.fn().mockResolvedValue({ ok: true, status: 200 }),
      getLocation: () => ({
        origin: 'http://localhost:5173',
        href: 'http://localhost:5173/tai-khoan',
      }),
    });
    await service.init();

    // Lần chuyển đăng nhập tự động đặt cờ chặn chuyển tự động trùng lặp.
    service.handleUnauthorized();
    expect(mockKc.login).toHaveBeenCalledTimes(1);

    // Người dùng quay lại (Back/bfcache) và chủ động bấm Đăng nhập lần nữa vẫn gọi được.
    await service.login();
    await service.login();
    expect(mockKc.login).toHaveBeenCalledTimes(3);
  });
});
