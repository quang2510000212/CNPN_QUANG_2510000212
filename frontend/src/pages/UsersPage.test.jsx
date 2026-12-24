import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { setForbiddenMutationHandler } from '../api/apiClient';
import { GUEST_AUTH_STATE } from '../auth/authContext';
import { AuthProvider } from '../auth/AuthProvider';
import { ApiFeedbackBridge } from '../components/ApiFeedbackBridge';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { appTheme } from '../theme/themeConfig';
import { UsersPage } from './UsersPage';

function createJsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => (status === 204 ? '' : JSON.stringify(data)),
  };
}

function renderUsersRoute(permissions = ['USER_MANAGE'], { refreshPermissions = null } = {}) {
  return render(
    <ConfigProvider
      locale={viVN}
      theme={{ ...appTheme, token: { ...appTheme.token, motion: false } }}
    >
      <AntdApp>
        <ApiFeedbackBridge />
        <AuthProvider
          value={{
            ...GUEST_AUTH_STATE,
            isAuthenticated: true,
            permissions,
            refreshPermissions,
            account: {
              id: 'u-admin',
              username: 'admin',
              email: 'admin@example.com',
              fullName: 'Quản trị hệ thống',
              roles: ['ADMIN'],
              permissions,
              reader: null,
            },
            user: {
              id: 'u-admin',
              username: 'admin',
              email: 'admin@example.com',
              fullName: 'Quản trị hệ thống',
              roles: ['ADMIN'],
            },
          }}
        >
          <MemoryRouter initialEntries={['/quan-tri/nguoi-dung']}>
            <Routes>
              <Route
                path="/quan-tri/nguoi-dung"
                element={
                  <ProtectedRoute permission="USER_MANAGE">
                    <UsersPage />
                  </ProtectedRoute>
                }
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </AntdApp>
    </ConfigProvider>,
  );
}

const SAMPLE_ROLES = [
  { name: 'ADMIN', description: 'Quản trị hệ thống', system: true },
  { name: 'LIBRARIAN', description: 'Thủ thư', system: true },
  { name: 'READER', description: 'Độc giả', system: true },
];

const USER_ACTIVE = {
  id: '00000000-0000-0000-0000-000000000001',
  username: 'thuthu01',
  email: 'thuthu01@example.com',
  firstName: 'Văn An',
  lastName: 'Nguyễn',
  enabled: true,
  roles: ['LIBRARIAN'],
  createdAt: '2027-01-15T09:30:00+07:00',
};

const USER_LOCKED = {
  id: '00000000-0000-0000-0000-000000000002',
  username: 'docgia01',
  email: 'docgia01@example.com',
  firstName: 'Thị Bình',
  lastName: 'Trần',
  enabled: false,
  roles: ['READER'],
  createdAt: '2027-01-16T14:00:00+07:00',
};

const SAMPLE_USERS_PAGE = {
  items: [USER_ACTIVE, USER_LOCKED],
  page: 0,
  size: 20,
  totalItems: 2,
  totalPages: 1,
};

function createUsersFetchMock(usersHandler) {
  return vi.fn((url, options = {}) => {
    if (url === '/api/roles') {
      return Promise.resolve(createJsonResponse(SAMPLE_ROLES));
    }
    if (url.startsWith('/api/users')) {
      return usersHandler(url, options);
    }
    return Promise.reject(new Error(`Unexpected URL: ${url}`));
  });
}

describe('UsersPage (FR-08, TC-08-01, SCR-15)', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    setForbiddenMutationHandler(null);
    vi.restoreAllMocks();
  });

  // FR-08, FR-05, TC-08-01, SCR-15: thiếu quyền USER_MANAGE nhận 403 không gọi API; có USER_MANAGE thấy đủ 7 cột, cột Hoạt động chỉ hiện chữ trạng thái (chưa có công tắc CQ2-64).
  it('chặn người thiếu quyền USER_MANAGE bằng 403 và hiển thị đủ cột bảng người dùng (TC-08-01)', async () => {
    const fetchMock = createUsersFetchMock(() =>
      Promise.resolve(createJsonResponse(SAMPLE_USERS_PAGE)),
    );
    globalThis.fetch = fetchMock;

    const { unmount } = renderUsersRoute(['ROLE_MANAGE']);
    expect(screen.getByText('403')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    unmount();

    renderUsersRoute(['USER_MANAGE']);

    await waitFor(() => {
      expect(screen.getByText('thuthu01')).toBeInTheDocument();
    });

    expect(screen.getByText('Nguyễn Văn An')).toBeInTheDocument();
    expect(screen.getByText('thuthu01@example.com')).toBeInTheDocument();
    expect(screen.getByText('Thủ thư')).toBeInTheDocument();
    expect(screen.getByText('Đang hoạt động')).toBeInTheDocument();
    expect(screen.getByText('15/01/2027 09:30:00')).toBeInTheDocument();

    expect(screen.getByText('docgia01')).toBeInTheDocument();
    expect(screen.getByText('Trần Thị Bình')).toBeInTheDocument();
    expect(screen.getByText('Đã khóa')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Sửa người dùng thuthu01' })).toBeEnabled();
    expect(screen.getByRole('switch', { name: 'Khóa tài khoản thuthu01' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Đổi vai trò người dùng thuthu01' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Đặt lại mật khẩu cho thuthu01' })).toBeEnabled();
  });

  // FR-08, TC-08-01, SCR-15: ô từ khóa không gọi API theo từng phím; phân trang server và đổi bộ lọc từ trang 2 về trang 1; danh sách vai trò lấy từ GET /api/roles.
  it('không gọi API theo từng phím, lọc theo vai trò từ /api/roles và về trang 1 khi đổi bộ lọc (TC-08-01)', async () => {
    const user = userEvent.setup({ delay: null });
    const userGetCalls = [];
    globalThis.fetch = createUsersFetchMock((url) => {
      userGetCalls.push(url);
      const parsed = new URL(url, 'http://localhost');
      const page = Number(parsed.searchParams.get('page') || 0);
      return Promise.resolve(
        createJsonResponse({
          items: [page === 1 ? USER_LOCKED : USER_ACTIVE],
          page,
          size: 20,
          totalItems: 25,
          totalPages: 2,
        }),
      );
    });

    renderUsersRoute(['USER_MANAGE']);

    await waitFor(() => {
      expect(screen.getByText('thuthu01')).toBeInTheDocument();
    });
    expect(userGetCalls).toHaveLength(1);

    await user.click(screen.getByTitle('2'));
    await waitFor(() => {
      expect(screen.getByText('docgia01')).toBeInTheDocument();
    });
    expect(new URL(userGetCalls[1], 'http://localhost').searchParams.get('page')).toBe('1');

    const keywordInput = screen.getByLabelText('Từ khóa tìm kiếm người dùng');
    await user.type(keywordInput, 'thuthu');
    expect(userGetCalls).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: /Tìm kiếm/i }));
    await waitFor(() => {
      expect(userGetCalls).toHaveLength(3);
    });
    const searchUrl = new URL(userGetCalls[2], 'http://localhost');
    expect(searchUrl.searchParams.get('q')).toBe('thuthu');
    expect(searchUrl.searchParams.get('page')).toBe('0');

    await user.click(screen.getByRole('combobox', { name: 'Lọc theo vai trò' }));
    await user.click(await screen.findByTitle('LIBRARIAN (Thủ thư)'));
    await waitFor(() => {
      expect(userGetCalls).toHaveLength(4);
    });
    const roleUrl = new URL(userGetCalls[3], 'http://localhost');
    expect(roleUrl.searchParams.get('role')).toBe('LIBRARIAN');
    expect(roleUrl.searchParams.get('page')).toBe('0');

    await user.click(screen.getByRole('combobox', { name: 'Lọc theo trạng thái' }));
    await user.click(await screen.findByTitle('Đã khóa'));
    await waitFor(() => {
      expect(userGetCalls).toHaveLength(5);
    });
    const statusUrl = new URL(userGetCalls[4], 'http://localhost');
    expect(statusUrl.searchParams.get('enabled')).toBe('false');
    expect(statusUrl.searchParams.get('page')).toBe('0');
  });

  // FR-08, TC-08-01, CH-08, SCR-15: tạo người dùng che mật khẩu tạm với autoComplete="new-password", chặn mật khẩu < 8 ký tự, hiện nguyên văn lỗi 403 vượt quyền không trùng, hiện 409/errors[].field dưới đúng trường và chặn bấm Lưu đúp.
  it('tạo người dùng đúng kiểm tra mật khẩu tạm, hiện nguyên văn lỗi vượt quyền 403, lỗi 409 và chặn bấm Lưu đúp (TC-08-01)', async () => {
    const user = userEvent.setup({ delay: null });
    let resolveCreate;
    const createPromise = new Promise((resolve) => {
      resolveCreate = resolve;
    });
    const escalationError = {
      status: 403,
      code: 'FORBIDDEN',
      message: 'Bạn không được gán vai trò có quyền vượt quá quyền của mình.',
      errors: [],
    };
    const duplicateError = {
      status: 409,
      code: 'CONFLICT',
      message: 'Tên đăng nhập đã tồn tại',
      errors: [{ field: 'username', code: 'CONFLICT', message: 'Tên đăng nhập đã tồn tại' }],
    };

    let postAttempt = 0;
    const fetchMock = createUsersFetchMock((url, options) => {
      if (options.method === 'POST' && url === '/api/users') {
        postAttempt += 1;
        if (postAttempt === 1) {
          return Promise.resolve(createJsonResponse(escalationError, 403));
        }
        if (postAttempt === 2) {
          return Promise.resolve(createJsonResponse(duplicateError, 409));
        }
        return createPromise;
      }
      return Promise.resolve(createJsonResponse(SAMPLE_USERS_PAGE));
    });
    globalThis.fetch = fetchMock;

    renderUsersRoute(['USER_MANAGE']);

    await waitFor(() => {
      expect(screen.getByText('thuthu01')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Tạo người dùng/i }));
    const dialog = await screen.findByRole('dialog');

    const usernameInput = within(dialog).getByLabelText('Tên đăng nhập');
    const emailInput = within(dialog).getByLabelText('Email');
    const lastNameInput = within(dialog).getByLabelText('Họ');
    const firstNameInput = within(dialog).getByLabelText('Tên');
    const passwordInput = within(dialog).getByLabelText('Mật khẩu tạm');
    const rolesSelect = within(dialog).getByRole('combobox', { name: 'Vai trò' });
    const saveButton = within(dialog).getByRole('button', { name: 'Lưu' });

    expect(passwordInput).toHaveAttribute('type', 'password');
    expect(passwordInput).toHaveAttribute('autocomplete', 'new-password');

    await user.type(usernameInput, 'thuthu02');
    await user.type(emailInput, 'thuthu02@example.com');
    await user.type(lastNameInput, 'Lê');
    await user.type(firstNameInput, 'Minh');
    await user.type(passwordInput, '1234567');
    await user.click(rolesSelect);
    await user.click(await screen.findByTitle('ADMIN (Quản trị viên)'));
    await user.click(saveButton);

    await waitFor(() => {
      expect(within(dialog).getByText('Mật khẩu tạm phải có ít nhất 8 ký tự.')).toBeInTheDocument();
    });
    expect(postAttempt).toBe(0);

    await user.clear(passwordInput);
    await user.type(passwordInput, 'MatKhauTam123');
    await user.click(saveButton);

    await waitFor(() => {
      expect(
        screen.getAllByText('Bạn không được gán vai trò có quyền vượt quá quyền của mình.'),
      ).toHaveLength(1);
    });
    expect(usernameInput).toHaveValue('thuthu02');

    await user.click(saveButton);
    await waitFor(() => {
      expect(within(dialog).getByText('Tên đăng nhập đã tồn tại')).toBeInTheDocument();
    });
    expect(emailInput).toHaveValue('thuthu02@example.com');

    await user.clear(usernameInput);
    await user.type(usernameInput, 'thuthu03');
    await user.click(saveButton);
    await user.click(saveButton);

    await waitFor(() => {
      expect(postAttempt).toBe(3);
    });
    expect(saveButton).toBeDisabled();

    const postCall = fetchMock.mock.calls.filter(([, opts]) => opts?.method === 'POST')[2];
    expect(JSON.parse(postCall[1].body)).toEqual({
      username: 'thuthu03',
      email: 'thuthu02@example.com',
      firstName: 'Minh',
      lastName: 'Lê',
      temporaryPassword: 'MatKhauTam123',
      roles: ['ADMIN'],
    });

    resolveCreate(createJsonResponse({ ...USER_ACTIVE, id: 'u-3', username: 'thuthu03' }, 201));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  // FR-08, SCR-15: sửa người dùng khóa ô tên đăng nhập, không có mật khẩu tạm hay vai trò và gửi PUT đúng payload.
  it('mở modal sửa khóa tên đăng nhập và gửi PUT cập nhật email, họ, tên', async () => {
    const user = userEvent.setup({ delay: null });
    const updatedUser = { ...USER_ACTIVE, firstName: 'Hoàng An' };
    const fetchMock = createUsersFetchMock((url, options) => {
      if (options.method === 'PUT' && url === `/api/users/${USER_ACTIVE.id}`) {
        return Promise.resolve(createJsonResponse(updatedUser));
      }
      return Promise.resolve(createJsonResponse(SAMPLE_USERS_PAGE));
    });
    globalThis.fetch = fetchMock;

    renderUsersRoute(['USER_MANAGE']);

    await waitFor(() => {
      expect(screen.getByText('thuthu01')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Sửa người dùng thuthu01' }));
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).getByLabelText('Tên đăng nhập')).toBeDisabled();
    expect(within(dialog).queryByLabelText('Mật khẩu tạm')).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('combobox', { name: 'Vai trò' })).not.toBeInTheDocument();

    const firstNameInput = within(dialog).getByLabelText('Tên');
    await user.clear(firstNameInput);
    await user.type(firstNameInput, 'Hoàng An');
    await user.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    const putCall = fetchMock.mock.calls.find(([, opts]) => opts?.method === 'PUT');
    expect(putCall[0]).toBe(`/api/users/${USER_ACTIVE.id}`);
    expect(JSON.parse(putCall[1].body)).toEqual({
      email: 'thuthu01@example.com',
      firstName: 'Hoàng An',
      lastName: 'Nguyễn',
    });
  });

  // FR-08, SPRINT-2-FE-chung, NFR-09: chặn phản hồi cũ về muộn, hiển thị đủ lỗi kèm Thử lại, rỗng đúng câu đặc tả và trang 403.
  it('chặn phản hồi cũ về muộn và hiển thị trạng thái lỗi, rỗng, 403 đúng đặc tả', async () => {
    const user = userEvent.setup({ delay: null });
    let resolveSlow;
    let resolveFast;
    globalThis.fetch = createUsersFetchMock((url) => {
      const parsed = new URL(url, 'http://localhost');
      if (parsed.searchParams.get('enabled') === 'false') {
        return new Promise((resolve) => {
          resolveFast = resolve;
        });
      }
      return new Promise((resolve) => {
        resolveSlow = resolve;
      });
    });

    const { unmount } = renderUsersRoute(['USER_MANAGE']);
    await waitFor(() => {
      expect(resolveSlow).toBeTypeOf('function');
    });

    await user.click(screen.getByRole('combobox', { name: 'Lọc theo trạng thái' }));
    await user.click(await screen.findByTitle('Đã khóa'));

    await waitFor(() => {
      expect(resolveFast).toBeTypeOf('function');
    });

    resolveFast(
      createJsonResponse({
        items: [USER_LOCKED],
        page: 0,
        size: 20,
        totalItems: 1,
        totalPages: 1,
      }),
    );

    await waitFor(() => {
      expect(screen.getByText('docgia01')).toBeInTheDocument();
    });

    resolveSlow(
      createJsonResponse({
        items: [USER_ACTIVE],
        page: 0,
        size: 20,
        totalItems: 1,
        totalPages: 1,
      }),
    );

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.getByText('docgia01')).toBeInTheDocument();
    expect(screen.queryByText('thuthu01')).not.toBeInTheDocument();
    unmount();

    const serverError = { status: 500, code: 'INTERNAL_ERROR', message: 'Lỗi máy chủ' };
    const forbiddenError = { status: 403, code: 'FORBIDDEN', message: 'Thiếu quyền' };
    let usersAttempt = 0;
    globalThis.fetch = createUsersFetchMock(() => {
      usersAttempt += 1;
      if (usersAttempt === 1) {
        return Promise.resolve(createJsonResponse(serverError, 500));
      }
      if (usersAttempt === 2) {
        return Promise.resolve(
          createJsonResponse({ items: [], page: 0, size: 20, totalItems: 0, totalPages: 0 }),
        );
      }
      return Promise.resolve(createJsonResponse(forbiddenError, 403));
    });

    const { unmount: unmountRetry } = renderUsersRoute(['USER_MANAGE']);
    await waitFor(() => {
      expect(screen.getByText('Không tải được danh sách người dùng')).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: 'Thử lại' }));

    await waitFor(() => {
      expect(screen.getByText('Không có người dùng phù hợp')).toBeInTheDocument();
    });
    unmountRetry();

    renderUsersRoute(['USER_MANAGE']);
    await waitFor(() => {
      expect(screen.getByText('403')).toBeInTheDocument();
    });
  });

  // FR-09, TC-09-03, SCR-15: công tắc của chính mình (so bằng account.id) bị vô hiệu kèm lời giải thích nhìn thấy được; khóa/mở khóa người khác có Popconfirm, 403 không trùng, 502 hiện nguyên văn câu server, hết dòng trang cuối tự lùi trang.
  it('vô hiệu công tắc của chính mình kèm giải thích, xác nhận khóa/mở khóa và lùi trang khi hết dòng (TC-09-03)', async () => {
    const user = userEvent.setup({ delay: null });
    const currentUserRow = {
      id: 'u-admin',
      username: 'admin_other_label',
      email: 'admin@example.com',
      firstName: 'Hệ thống',
      lastName: 'Quản trị',
      enabled: true,
      roles: ['ADMIN'],
      createdAt: '2027-01-10T08:00:00+07:00',
    };
    const forbiddenError = {
      status: 403,
      code: 'FORBIDDEN',
      message: 'Bạn không có quyền khóa tài khoản này.',
    };
    const keycloakError = {
      status: 502,
      code: 'KEYCLOAK_UNAVAILABLE',
      message: 'Keycloak không phản hồi, chưa có thay đổi nào được lưu.',
    };

    let toggleAttempt = 0;
    let isUnlockedOnPageTwo = false;
    const fetchMock = createUsersFetchMock((url, options) => {
      if (options.method === 'PUT' && url === `/api/users/${USER_LOCKED.id}/enabled`) {
        toggleAttempt += 1;
        if (toggleAttempt === 1) {
          return Promise.resolve(createJsonResponse(forbiddenError, 403));
        }
        if (toggleAttempt === 2) {
          return Promise.resolve(createJsonResponse(keycloakError, 502));
        }
        isUnlockedOnPageTwo = true;
        return Promise.resolve(createJsonResponse({ ...USER_LOCKED, enabled: true }));
      }

      const parsed = new URL(url, 'http://localhost');
      const page = Number(parsed.searchParams.get('page') || 0);
      if (page === 1) {
        return Promise.resolve(
          createJsonResponse({
            items: isUnlockedOnPageTwo ? [] : [USER_LOCKED],
            page: 1,
            size: 20,
            totalItems: isUnlockedOnPageTwo ? 20 : 21,
            totalPages: isUnlockedOnPageTwo ? 1 : 2,
          }),
        );
      }
      return Promise.resolve(
        createJsonResponse({
          items: [currentUserRow, USER_ACTIVE],
          page: 0,
          size: 20,
          totalItems: isUnlockedOnPageTwo ? 20 : 21,
          totalPages: isUnlockedOnPageTwo ? 1 : 2,
        }),
      );
    });
    globalThis.fetch = fetchMock;

    renderUsersRoute(['USER_MANAGE']);

    await waitFor(() => {
      expect(screen.getByText('admin_other_label')).toBeInTheDocument();
    });

    const selfSwitch = screen.getByRole('switch', {
      name: 'Trạng thái hoạt động của admin_other_label',
    });
    expect(selfSwitch).toBeDisabled();
    expect(screen.getByText('Không thể tự khóa tài khoản của chính mình')).toBeInTheDocument();

    await user.click(screen.getByTitle('2'));
    await waitFor(() => {
      expect(screen.getByText('docgia01')).toBeInTheDocument();
    });

    const unlockSwitch = screen.getByRole('switch', { name: 'Mở khóa tài khoản docgia01' });
    await user.click(unlockSwitch);
    expect(toggleAttempt).toBe(0);
    await user.click(await screen.findByRole('button', { name: 'Mở khóa' }));

    await waitFor(() => {
      expect(screen.getAllByText('Bạn không có quyền khóa tài khoản này.')).toHaveLength(1);
    });

    await user.click(unlockSwitch);
    await user.click(await screen.findByRole('button', { name: 'Mở khóa' }));

    await waitFor(() => {
      expect(
        screen.getByText('Keycloak không phản hồi, chưa có thay đổi nào được lưu.'),
      ).toBeInTheDocument();
    });

    await user.click(unlockSwitch);
    await user.click(await screen.findByRole('button', { name: 'Mở khóa' }));

    await waitFor(() => {
      expect(screen.getByText('admin_other_label')).toBeInTheDocument();
    });

    const putCall = fetchMock.mock.calls.find(([, opts]) => opts?.method === 'PUT');
    expect(JSON.parse(putCall[1].body)).toEqual({ enabled: true });

    const userGetPages = fetchMock.mock.calls
      .filter(([url, opts]) => {
        const method = opts?.method || 'GET';
        return url.startsWith('/api/users') && method === 'GET';
      })
      .map(([url]) => new URL(url, 'http://localhost').searchParams.get('page'));
    expect(userGetPages[userGetPages.length - 1]).toBe('0');
  });

  // FR-09, CH-08, TC-09-03, SCR-15: đổi vai trò yêu cầu ít nhất một vai trò, hiện nguyên văn lỗi tự bỏ ADMIN (400) / vượt quyền (403 không trùng) / 502 và gọi refreshPermissions khi đổi vai trò của chính mình.
  it('đổi vai trò xử lý lỗi tự bỏ ADMIN, vượt quyền 403, 502 và gọi refreshPermissions cho chính mình (TC-09-03)', async () => {
    const user = userEvent.setup({ delay: null });
    const refreshPermissions = vi.fn().mockResolvedValue(undefined);
    const currentUserRow = {
      id: 'u-admin',
      username: 'admin',
      email: 'admin@example.com',
      firstName: 'Hệ thống',
      lastName: 'Quản trị',
      enabled: true,
      roles: ['ADMIN'],
      createdAt: '2027-01-10T08:00:00+07:00',
    };
    const removeOwnAdminError = {
      status: 400,
      code: 'CANNOT_REMOVE_OWN_ADMIN',
      message: 'Không thể tự thu hồi vai trò ADMIN của chính mình.',
      errors: [],
    };
    const escalationError = {
      status: 403,
      code: 'FORBIDDEN',
      message: 'Không được gán vai trò có quyền mà bạn không có.',
      errors: [],
    };
    const keycloakError = {
      status: 502,
      code: 'KEYCLOAK_UNAVAILABLE',
      message: 'Máy chủ Keycloak tạm thời không phản hồi.',
      errors: [],
    };

    let selfRolePutCount = 0;
    const fetchMock = createUsersFetchMock((url, options) => {
      if (options.method === 'PUT' && url === '/api/users/u-admin/roles') {
        selfRolePutCount += 1;
        if (selfRolePutCount === 1) {
          return Promise.resolve(createJsonResponse(removeOwnAdminError, 400));
        }
        if (selfRolePutCount === 2) {
          return Promise.resolve(createJsonResponse(escalationError, 403));
        }
        if (selfRolePutCount === 3) {
          return Promise.resolve(createJsonResponse(keycloakError, 502));
        }
        return Promise.resolve(
          createJsonResponse({ ...currentUserRow, roles: ['ADMIN', 'LIBRARIAN'] }),
        );
      }
      if (options.method === 'PUT' && url === `/api/users/${USER_ACTIVE.id}/roles`) {
        return Promise.resolve(createJsonResponse({ ...USER_ACTIVE, roles: ['READER'] }));
      }
      return Promise.resolve(
        createJsonResponse({
          items: [currentUserRow, USER_ACTIVE],
          page: 0,
          size: 20,
          totalItems: 2,
          totalPages: 1,
        }),
      );
    });
    globalThis.fetch = fetchMock;

    renderUsersRoute(['USER_MANAGE'], { refreshPermissions });

    await waitFor(() => {
      expect(screen.getByText('admin')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Đổi vai trò người dùng admin' }));
    const dialog = await screen.findByRole('dialog');
    const rolesCombobox = within(dialog).getByRole('combobox', { name: 'Vai trò' });
    const saveButton = within(dialog).getByRole('button', { name: 'Lưu' });

    await user.click(rolesCombobox);
    await user.keyboard('{Backspace}');
    await user.click(saveButton);
    await waitFor(() => {
      expect(within(dialog).getByText('Vui lòng chọn ít nhất một vai trò.')).toBeInTheDocument();
    });
    expect(selfRolePutCount).toBe(0);

    await user.click(rolesCombobox);
    await user.click(await screen.findByTitle('LIBRARIAN (Thủ thư)'));
    await user.click(saveButton);

    await waitFor(() => {
      expect(
        screen.getByText('Không thể tự thu hồi vai trò ADMIN của chính mình.'),
      ).toBeInTheDocument();
    });

    await user.click(saveButton);
    await waitFor(() => {
      expect(screen.getAllByText('Không được gán vai trò có quyền mà bạn không có.')).toHaveLength(
        1,
      );
    });

    await user.click(saveButton);
    await waitFor(() => {
      expect(screen.getByText('Máy chủ Keycloak tạm thời không phản hồi.')).toBeInTheDocument();
    });

    await user.click(rolesCombobox);
    await user.click(await screen.findByTitle('ADMIN (Quản trị viên)'));
    await user.click(saveButton);

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(refreshPermissions).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Đổi vai trò người dùng thuthu01' }));
    const otherDialog = await screen.findByRole('dialog');
    await user.click(within(otherDialog).getByRole('button', { name: 'Lưu' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(refreshPermissions).toHaveBeenCalledTimes(1);
  });

  // FR-09, SCR-15: đặt lại mật khẩu có Popconfirm xác nhận, gọi POST /api/users/{id}/reset-password (204) và hiện câu lỗi 502 từ server.
  it('xác nhận trước khi đặt lại mật khẩu, hiện lỗi 502 và gửi POST reset-password 204', async () => {
    const user = userEvent.setup({ delay: null });
    const keycloakError = {
      status: 502,
      code: 'KEYCLOAK_UNAVAILABLE',
      message: 'Không thể gửi email vì Keycloak không phản hồi.',
    };
    let resetCalls = 0;
    globalThis.fetch = createUsersFetchMock((url, options) => {
      if (options.method === 'POST' && url === `/api/users/${USER_ACTIVE.id}/reset-password`) {
        resetCalls += 1;
        if (resetCalls === 1) {
          return Promise.resolve(createJsonResponse(keycloakError, 502));
        }
        return Promise.resolve(createJsonResponse(undefined, 204));
      }
      return Promise.resolve(createJsonResponse(SAMPLE_USERS_PAGE));
    });

    renderUsersRoute(['USER_MANAGE']);

    await waitFor(() => {
      expect(screen.getByText('thuthu01')).toBeInTheDocument();
    });

    const resetButton = screen.getByRole('button', { name: 'Đặt lại mật khẩu cho thuthu01' });
    await user.click(resetButton);
    expect(resetCalls).toBe(0);
    await user.click(await screen.findByRole('button', { name: 'Gửi email' }));

    await waitFor(() => {
      expect(
        screen.getByText('Không thể gửi email vì Keycloak không phản hồi.'),
      ).toBeInTheDocument();
    });

    await user.click(resetButton);
    await user.click(await screen.findByRole('button', { name: 'Gửi email' }));

    await waitFor(() => {
      expect(screen.getByText('Đã gửi email đặt lại mật khẩu cho thuthu01.')).toBeInTheDocument();
    });
    expect(resetCalls).toBe(2);
  });
});
