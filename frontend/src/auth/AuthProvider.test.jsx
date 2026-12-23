import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { resetApiAuth } from '../api/apiClient';
import { AppLayout } from '../layout/AppLayout';
import { appTheme } from '../theme/themeConfig';
import { AuthProvider } from './AuthProvider';
import { useAuth } from './authContext';
import { AUTH_401_REDIRECT_STORAGE_KEY, createKeycloakService } from './keycloakService';

function createJsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => JSON.stringify(data),
  };
}

function flushPromises() {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function AuthStateProbe() {
  const { isAuthenticated, isLoadingAccount, account, permissions, refreshPermissions } = useAuth();
  return (
    <div>
      <span data-testid="auth-status">{isAuthenticated ? 'authenticated' : 'guest'}</span>
      <span data-testid="account-loading">{isLoadingAccount ? 'loading' : 'idle'}</span>
      <span data-testid="account-name">{account?.fullName || 'none'}</span>
      <span data-testid="permissions">{permissions.join(',')}</span>
      <button type="button" onClick={() => void refreshPermissions?.()}>
        Làm mới quyền
      </button>
    </div>
  );
}

describe('AuthProvider', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    sessionStorage.clear();
    resetApiAuth();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    sessionStorage.clear();
    resetApiAuth();
    vi.restoreAllMocks();
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
  });

  // FR-01, FR-03: dưới React StrictMode, keycloak.init và GET /api/me chỉ chạy đúng một lần và dữ liệu dùng chung qua context.
  it('chạy keycloak.init và GET /api/me đúng một lần kể cả dưới StrictMode', async () => {
    const mockKc = {
      authenticated: true,
      token: 'valid-token',
      init: vi.fn().mockResolvedValue(true),
      updateToken: vi.fn().mockResolvedValue(false),
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    };
    const probeFetch = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    const service = createKeycloakService({
      createKeycloak: () => mockKc,
      fetchImpl: probeFetch,
    });

    const apiFetch = vi.fn().mockResolvedValue(
      createJsonResponse({
        id: 'u-1',
        username: 'docgia01',
        email: 'docgia01@example.com',
        fullName: 'Nguyễn An',
        roles: ['READER'],
        permissions: ['LOAN_VIEW_OWN'],
        reader: null,
      }),
    );
    globalThis.fetch = apiFetch;

    render(
      <StrictMode>
        <AuthProvider keycloakService={service}>
          <AuthStateProbe />
          <AuthStateProbe />
        </AuthProvider>
      </StrictMode>,
    );

    await waitFor(() => {
      expect(screen.getAllByTestId('account-name')[0]).toHaveTextContent('Nguyễn An');
    });

    expect(probeFetch).toHaveBeenCalledTimes(1);
    expect(mockKc.init).toHaveBeenCalledTimes(1);
    expect(apiFetch).toHaveBeenCalledTimes(1);
    expect(apiFetch.mock.calls[0][0]).toBe('/api/me');
    expect(screen.getAllByTestId('permissions')).toHaveLength(2);
    expect(screen.getAllByTestId('permissions')[1]).toHaveTextContent('LOAN_VIEW_OWN');
  });

  // FR-01: khi không kết nối được Keycloak thì hiện cảnh báo kèm nút Thử lại, vô hiệu nút đăng nhập/đăng ký, phần công khai vẫn dùng được.
  it('hiện cảnh báo và vô hiệu đăng nhập/đăng ký khi Keycloak không kết nối được, thử lại thành công với instance mới', async () => {
    const user = userEvent.setup();
    const probeFetch = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce({ ok: true, status: 200 });

    const mockKc = {
      authenticated: false,
      init: vi.fn().mockResolvedValue(false),
      updateToken: vi.fn(),
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    };
    const createKeycloak = vi.fn().mockReturnValue(mockKc);
    const service = createKeycloakService({
      createKeycloak,
      fetchImpl: probeFetch,
    });

    render(
      <ConfigProvider locale={viVN} theme={appTheme}>
        <AuthProvider keycloakService={service}>
          <MemoryRouter initialEntries={['/']}>
            <AppLayout>
              <div>Nội dung công khai</div>
            </AppLayout>
          </MemoryRouter>
        </AuthProvider>
      </ConfigProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Không thể kết nối đến máy chủ xác thực/i)).toBeInTheDocument();
    });

    expect(screen.getByText('Nội dung công khai')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đăng nhập' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Đăng ký' })).toBeDisabled();
    expect(createKeycloak).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Thử lại' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Đăng nhập' })).toBeEnabled();
    });
    expect(screen.getByRole('button', { name: 'Đăng ký' })).toBeEnabled();
    expect(createKeycloak).toHaveBeenCalledTimes(1);
    expect(mockKc.init).toHaveBeenCalledTimes(1);
  });

  // FR-05: khi tab hiện lại (visibilitychange), tải lại quyền có giãn cách tối thiểu 30 giây, không gọi chồng và không nháy mất dữ liệu cũ.
  it('tải lại quyền khi tab hiện lại sau 30 giây, không gọi dồn dập và giữ dữ liệu cũ khi đang tải', async () => {
    let nowMs = 100000;
    vi.spyOn(Date, 'now').mockImplementation(() => nowMs);

    const mockKc = {
      authenticated: true,
      token: 'valid-token',
      init: vi.fn().mockResolvedValue(true),
      updateToken: vi.fn().mockResolvedValue(false),
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    };
    const service = createKeycloakService({
      createKeycloak: () => mockKc,
      fetchImpl: vi.fn().mockResolvedValue({ ok: true, status: 200 }),
    });

    let resolveSecondFetch;
    const secondFetchPromise = new Promise((resolve) => {
      resolveSecondFetch = resolve;
    });

    const apiFetch = vi
      .fn()
      .mockResolvedValueOnce(
        createJsonResponse({
          id: 'u-1',
          username: 'admin',
          email: 'admin@example.com',
          fullName: 'Quản trị',
          roles: ['ADMIN'],
          permissions: ['BOOK_VIEW'],
          reader: null,
        }),
      )
      .mockReturnValueOnce(secondFetchPromise);
    globalThis.fetch = apiFetch;

    const { unmount } = render(
      <AuthProvider keycloakService={service}>
        <AuthStateProbe />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('permissions')).toHaveTextContent('BOOK_VIEW');
    });
    expect(apiFetch).toHaveBeenCalledTimes(1);

    // Chưa đủ 30 giây: không gọi lại /api/me (chờ các promise bất đồng bộ chạy hết trước khi assert).
    nowMs += 10000;
    await act(async () => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
      document.dispatchEvent(new Event('visibilitychange'));
      await flushPromises();
    });
    expect(apiFetch).toHaveBeenCalledTimes(1);

    // Đủ 30 giây: gọi tải lại nền; trong lúc chờ vẫn giữ dữ liệu cũ, không bật trạng thái đang tải.
    nowMs += 25000;
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledTimes(2);
    });
    expect(screen.getByTestId('account-loading')).toHaveTextContent('idle');
    expect(screen.getByTestId('account-name')).toHaveTextContent('Quản trị');

    // Gửi thêm sự kiện khi lệnh tải nền đang chạy: không gọi chồng.
    nowMs += 40000;
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
      await flushPromises();
    });
    expect(apiFetch).toHaveBeenCalledTimes(2);

    await act(async () => {
      resolveSecondFetch(
        createJsonResponse({
          id: 'u-1',
          username: 'admin',
          email: 'admin@example.com',
          fullName: 'Quản trị',
          roles: ['ADMIN'],
          permissions: ['BOOK_VIEW', 'ROLE_MANAGE'],
          reader: null,
        }),
      );
    });

    await waitFor(() => {
      expect(screen.getByTestId('permissions')).toHaveTextContent('BOOK_VIEW,ROLE_MANAGE');
    });

    // Sau khi unmount, listener visibilitychange phải được dọn sạch.
    unmount();
    nowMs += 60000;
    document.dispatchEvent(new Event('visibilitychange'));
    await flushPromises();
    expect(apiFetch).toHaveBeenCalledTimes(2);
  });

  // FR-05: giãn cách tải lại quyền tính theo lần thử gần nhất kể cả khi thất bại, tránh gọi dồn lúc server lỗi.
  it('tính giãn cách 30 giây theo lần thử tải lại quyền gần nhất kể cả khi thất bại', async () => {
    let nowMs = 200000;
    vi.spyOn(Date, 'now').mockImplementation(() => nowMs);

    const mockKc = {
      authenticated: true,
      token: 'valid-token',
      init: vi.fn().mockResolvedValue(true),
      updateToken: vi.fn().mockResolvedValue(false),
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    };
    const service = createKeycloakService({
      createKeycloak: () => mockKc,
      fetchImpl: vi.fn().mockResolvedValue({ ok: true, status: 200 }),
    });

    const apiFetch = vi
      .fn()
      .mockResolvedValueOnce(
        createJsonResponse({
          id: 'u-1',
          username: 'admin',
          email: 'admin@example.com',
          fullName: 'Quản trị',
          roles: ['ADMIN'],
          permissions: ['BOOK_VIEW'],
          reader: null,
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse({ status: 500, code: 'INTERNAL_ERROR', message: 'Lỗi máy chủ' }, 500),
      )
      .mockResolvedValueOnce(
        createJsonResponse({
          id: 'u-1',
          username: 'admin',
          email: 'admin@example.com',
          fullName: 'Quản trị',
          roles: ['ADMIN'],
          permissions: ['BOOK_VIEW', 'ROLE_MANAGE'],
          reader: null,
        }),
      );
    globalThis.fetch = apiFetch;

    render(
      <AuthProvider keycloakService={service}>
        <AuthStateProbe />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('permissions')).toHaveTextContent('BOOK_VIEW');
    });
    expect(apiFetch).toHaveBeenCalledTimes(1);

    // Sau 35 giây, lần thử tải lại quyền thất bại với 500 nhưng vẫn giữ dữ liệu cũ.
    nowMs += 35000;
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
      await flushPromises();
    });
    expect(apiFetch).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('permissions')).toHaveTextContent('BOOK_VIEW');

    // 10 giây sau lần thử thất bại: chưa đủ 30 giây nên không gọi dồn.
    nowMs += 10000;
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
      await flushPromises();
    });
    expect(apiFetch).toHaveBeenCalledTimes(2);

    // Sau đủ 30 giây tính từ lần thử thất bại: được phép thử lại và cập nhật quyền mới.
    nowMs += 25000;
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await waitFor(() => {
      expect(screen.getByTestId('permissions')).toHaveTextContent('BOOK_VIEW,ROLE_MANAGE');
    });
    expect(apiFetch).toHaveBeenCalledTimes(3);
  });

  // FR-04: nếu vừa chuyển đăng nhập do 401 trong 30 giây mà /api/me vẫn 401 thì chặn lặp và hiện lỗi kèm nút Thử lại.
  it('chặn vòng lặp 401 trên /api/me và hiển thị thông báo lỗi kèm nút Thử lại', async () => {
    const nowMs = 500000;
    sessionStorage.setItem(AUTH_401_REDIRECT_STORAGE_KEY, String(nowMs - 5000));

    const mockKc = {
      authenticated: true,
      token: 'tok-1',
      init: vi.fn().mockResolvedValue(true),
      updateToken: vi.fn().mockImplementation(async (minValidity) => {
        if (minValidity === -1) {
          mockKc.token = 'tok-2';
          return true;
        }
        return false;
      }),
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    };
    const service = createKeycloakService({
      createKeycloak: () => mockKc,
      fetchImpl: vi.fn().mockResolvedValue({ ok: true, status: 200 }),
      now: () => nowMs,
    });

    globalThis.fetch = vi.fn().mockResolvedValue(
      createJsonResponse(
        {
          status: 401,
          code: 'UNAUTHENTICATED',
          message: 'Token không hợp lệ',
          errors: [],
        },
        401,
      ),
    );

    render(
      <ConfigProvider locale={viVN} theme={appTheme}>
        <AuthProvider keycloakService={service}>
          <MemoryRouter initialEntries={['/']}>
            <AppLayout>
              <div>Trang chủ</div>
            </AppLayout>
          </MemoryRouter>
        </AuthProvider>
      </ConfigProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Phiên đăng nhập không được máy chủ chấp nhận/i)).toBeInTheDocument();
    });
    expect(mockKc.login).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
  });

  // FR-07: refreshPermissions sau khi lưu phân quyền phải bắt đầu yêu cầu GET /api/me MỚI ngay cả khi có yêu cầu cũ đang chạy, bỏ qua kết quả cũ đến sau và không nháy loading.
  it('refreshPermissions gửi yêu cầu /api/me mới ngay khi có yêu cầu cũ đang chạy và bỏ qua kết quả cũ đến sau', async () => {
    const user = userEvent.setup();
    let nowMs = 300000;
    vi.spyOn(Date, 'now').mockImplementation(() => nowMs);

    const mockKc = {
      authenticated: true,
      token: 'valid-token',
      init: vi.fn().mockResolvedValue(true),
      updateToken: vi.fn().mockResolvedValue(false),
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    };
    const service = createKeycloakService({
      createKeycloak: () => mockKc,
      fetchImpl: vi.fn().mockResolvedValue({ ok: true, status: 200 }),
    });

    let resolveStaleFetch;
    let resolveFreshFetch;
    const stalePromise = new Promise((resolve) => {
      resolveStaleFetch = resolve;
    });
    const freshPromise = new Promise((resolve) => {
      resolveFreshFetch = resolve;
    });

    const apiFetch = vi
      .fn()
      .mockResolvedValueOnce(
        createJsonResponse({
          id: 'u-1',
          username: 'admin',
          email: 'admin@example.com',
          fullName: 'Quản trị',
          roles: ['ADMIN'],
          permissions: ['ROLE_MANAGE', 'BOOK_VIEW'],
          reader: null,
        }),
      )
      .mockReturnValueOnce(stalePromise)
      .mockReturnValueOnce(freshPromise);
    globalThis.fetch = apiFetch;

    render(
      <AuthProvider keycloakService={service}>
        <AuthStateProbe />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('permissions')).toHaveTextContent('ROLE_MANAGE,BOOK_VIEW');
    });

    // Bắt đầu một yêu cầu nền cũ (visibilitychange) vẫn đang chạy.
    nowMs += 35000;
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledTimes(2);
    });

    // Gọi refreshPermissions ngay khi yêu cầu cũ chưa xong: phải gửi yêu cầu MỚI (lần 3) và không nháy loading.
    await user.click(screen.getByRole('button', { name: 'Làm mới quyền' }));
    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledTimes(3);
    });
    expect(screen.getByTestId('account-loading')).toHaveTextContent('idle');

    // Yêu cầu mới xong trước với quyền mới; sau đó yêu cầu cũ trả về quyền cũ không được ghi đè.
    await act(async () => {
      resolveFreshFetch(
        createJsonResponse({
          id: 'u-1',
          username: 'admin',
          email: 'admin@example.com',
          fullName: 'Quản trị',
          roles: ['ADMIN'],
          permissions: ['ROLE_MANAGE'],
          reader: null,
        }),
      );
    });
    await waitFor(() => {
      expect(screen.getByTestId('permissions')).toHaveTextContent('ROLE_MANAGE');
    });

    await act(async () => {
      resolveStaleFetch(
        createJsonResponse({
          id: 'u-1',
          username: 'admin',
          email: 'admin@example.com',
          fullName: 'Quản trị',
          roles: ['ADMIN'],
          permissions: ['ROLE_MANAGE', 'BOOK_VIEW'],
          reader: null,
        }),
      );
      await flushPromises();
    });
    expect(screen.getByTestId('permissions')).toHaveTextContent('ROLE_MANAGE');
  });
});
