import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { resetApiAuth, setForbiddenMutationHandler } from '../api/apiClient';
import { GUEST_AUTH_STATE } from '../auth/authContext';
import { AuthProvider } from '../auth/AuthProvider';
import { createKeycloakService } from '../auth/keycloakService';
import { ApiFeedbackBridge } from '../components/ApiFeedbackBridge';
import { AppRoutes } from '../App';
import { appTheme } from '../theme/themeConfig';
import { RolesPermissionsPage } from './RolesPermissionsPage';

const TEST_THEME = { ...appTheme, token: { ...appTheme.token, motion: false } };

function createJsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => (status === 204 ? '' : JSON.stringify(data)),
  };
}

const SAMPLE_ROLES = [
  { name: 'ADMIN', description: 'Quản trị hệ thống', system: true },
  { name: 'LIBRARIAN', description: 'Thủ thư', system: true },
  { name: 'ARCHIVIST', description: 'Lưu trữ', system: false },
];

const SAMPLE_PERMISSIONS = [
  { code: 'ROLE_MANAGE', name: 'Quản lý vai trò và quyền', module: 'Quản trị' },
  { code: 'USER_MANAGE', name: 'Quản lý người dùng', module: 'Quản trị' },
  { code: 'BOOK_VIEW', name: 'Xem sách', module: 'Sách' },
  { code: 'BOOK_MANAGE', name: 'Quản lý sách', module: 'Sách' },
];

const SAMPLE_ROLE_PERMISSIONS = [
  {
    roleName: 'ADMIN',
    permissionCodes: ['ROLE_MANAGE', 'USER_MANAGE', 'BOOK_VIEW', 'BOOK_MANAGE'],
  },
  { roleName: 'LIBRARIAN', permissionCodes: ['BOOK_VIEW'] },
  { roleName: 'ARCHIVIST', permissionCodes: ['BOOK_VIEW'] },
];

function renderPage({ refreshPermissions = vi.fn().mockResolvedValue(null) } = {}) {
  return render(
    <ConfigProvider locale={viVN} theme={TEST_THEME}>
      <AntdApp>
        <ApiFeedbackBridge />
        <AuthProvider
          value={{
            ...GUEST_AUTH_STATE,
            isAuthenticated: true,
            permissions: ['ROLE_MANAGE'],
            refreshPermissions,
          }}
        >
          <MemoryRouter initialEntries={['/quan-tri/vai-tro']}>
            <RolesPermissionsPage />
          </MemoryRouter>
        </AuthProvider>
      </AntdApp>
    </ConfigProvider>,
  );
}

function createMatrixFetchMock({
  roles = SAMPLE_ROLES,
  permissions = SAMPLE_PERMISSIONS,
  rolePermissions = SAMPLE_ROLE_PERMISSIONS,
} = {}) {
  return vi.fn(async (url) => {
    if (url === '/api/roles') {
      return createJsonResponse(roles);
    }
    if (url === '/api/permissions') {
      return createJsonResponse(permissions);
    }
    if (url === '/api/role-permissions') {
      return createJsonResponse(rolePermissions);
    }
    throw new Error(`Unexpected fetch URL: ${url}`);
  });
}

describe('RolesPermissionsPage - Tab Ma trận quyền (FR-07, CQ2-5)', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    sessionStorage.clear();
    resetApiAuth();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    sessionStorage.clear();
    resetApiAuth();
    setForbiddenMutationHandler(null);
    vi.restoreAllMocks();
  });

  // FR-07, TC-07-04: bỏ ROLE_MANAGE của ADMIN phải vô hiệu nút Lưu của cột ADMIN và hiện cảnh báo nhìn thấy được; tích lại thì hết cảnh báo và hết Chưa lưu.
  it('vô hiệu nút Lưu và hiện cảnh báo khi bỏ ROLE_MANAGE khỏi ADMIN, tích lại thì hết cảnh báo và Chưa lưu (TC-07-04)', async () => {
    const user = userEvent.setup();
    globalThis.fetch = createMatrixFetchMock();

    renderPage();

    await waitFor(() => {
      expect(screen.getByText('ADMIN')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: 'Ma trận quyền' }));

    const adminRoleManageCheckbox = await screen.findByRole('checkbox', {
      name: 'Quản lý vai trò và quyền - ADMIN',
    });
    const adminSaveButton = screen.getByRole('button', { name: 'Lưu quyền vai trò ADMIN' });

    // Không dùng scroll của rc-table (tránh MeasureRow nhân đôi nút Lưu ẩn); bảng nằm trong vùng cuộn ngang riêng.
    const scrollRegion = screen.getByRole('region', { name: 'Bảng ma trận quyền' });
    expect(scrollRegion).toHaveAttribute('tabindex', '0');
    for (const role of SAMPLE_ROLES) {
      expect(
        screen.getAllByRole('button', {
          name: `Lưu quyền vai trò ${role.name}`,
          hidden: true,
        }),
      ).toHaveLength(1);
    }

    expect(adminRoleManageCheckbox).toBeChecked();
    expect(adminSaveButton).toBeDisabled();
    expect(screen.queryByText('Chưa lưu')).not.toBeInTheDocument();

    // Bỏ chọn ROLE_MANAGE của ADMIN: hiện Chưa lưu, hiện cảnh báo, nút Lưu ADMIN vẫn bị vô hiệu.
    await user.click(adminRoleManageCheckbox);

    expect(adminRoleManageCheckbox).not.toBeChecked();
    expect(screen.getByText('Chưa lưu')).toBeInTheDocument();
    expect(
      screen.getByText('Không được bỏ quyền ROLE_MANAGE khỏi vai trò ADMIN.'),
    ).toBeInTheDocument();
    expect(adminSaveButton).toBeDisabled();

    // Tích lại ROLE_MANAGE: quay về đúng bản đã lưu nên hết Chưa lưu và hết cảnh báo.
    await user.click(adminRoleManageCheckbox);

    expect(adminRoleManageCheckbox).toBeChecked();
    expect(screen.queryByText('Chưa lưu')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Không được bỏ quyền ROLE_MANAGE khỏi vai trò ADMIN.'),
    ).not.toBeInTheDocument();
    expect(adminSaveButton).toBeDisabled();
  });

  // FR-07: lưu chỉ gửi vai trò của cột đó, khóa cột đang lưu, giữ nguyên bản nháp của cột khác kể cả khi hai cột lưu chồng nhau.
  it('cho phép hai cột lưu chồng nhau, khóa cột đang lưu và giữ nguyên lựa chọn chưa lưu của cột khác', async () => {
    const user = userEvent.setup();
    const refreshPermissions = vi.fn().mockResolvedValue(null);

    let resolveLibrarianPut;
    let resolveArchivistPut;
    const librarianPutPromise = new Promise((resolve) => {
      resolveLibrarianPut = resolve;
    });
    const archivistPutPromise = new Promise((resolve) => {
      resolveArchivistPut = resolve;
    });

    const fetchMock = vi.fn(async (url, init) => {
      if (url === '/api/roles') {
        return createJsonResponse(SAMPLE_ROLES);
      }
      if (url === '/api/permissions') {
        return createJsonResponse(SAMPLE_PERMISSIONS);
      }
      if (url === '/api/role-permissions') {
        return createJsonResponse(SAMPLE_ROLE_PERMISSIONS);
      }
      if (url === '/api/roles/LIBRARIAN/permissions' && init?.method === 'PUT') {
        return librarianPutPromise;
      }
      if (url === '/api/roles/ARCHIVIST/permissions' && init?.method === 'PUT') {
        return archivistPutPromise;
      }
      throw new Error(`Unexpected request: ${init?.method} ${url}`);
    });
    globalThis.fetch = fetchMock;

    renderPage({ refreshPermissions });

    await waitFor(() => {
      expect(screen.getByText('ADMIN')).toBeInTheDocument();
    });
    await user.click(screen.getByRole('tab', { name: 'Ma trận quyền' }));

    const librarianBookManage = await screen.findByRole('checkbox', {
      name: 'Quản lý sách - LIBRARIAN',
    });
    const archivistBookManage = screen.getByRole('checkbox', {
      name: 'Quản lý sách - ARCHIVIST',
    });
    const adminBookView = screen.getByRole('checkbox', {
      name: 'Xem sách - ADMIN',
    });

    // Chỉnh cả 3 cột: LIBRARIAN, ARCHIVIST và ADMIN.
    await user.click(librarianBookManage);
    await user.click(archivistBookManage);
    await user.click(adminBookView);
    expect(screen.getAllByText('Chưa lưu')).toHaveLength(3);

    const librarianSaveBtn = screen.getByRole('button', { name: 'Lưu quyền vai trò LIBRARIAN' });
    const archivistSaveBtn = screen.getByRole('button', { name: 'Lưu quyền vai trò ARCHIVIST' });

    // Bấm Lưu cột LIBRARIAN: khóa cột LIBRARIAN, cột ARCHIVIST vẫn thao tác và bấm Lưu được.
    await user.click(librarianSaveBtn);
    expect(librarianSaveBtn).toBeDisabled();
    expect(librarianBookManage).toBeDisabled();
    expect(archivistSaveBtn).toBeEnabled();

    // Lưu chồng cột ARCHIVIST trong khi LIBRARIAN chưa xong.
    await user.click(archivistSaveBtn);
    expect(archivistSaveBtn).toBeDisabled();
    expect(archivistBookManage).toBeDisabled();

    // ARCHIVIST hoàn tất trước.
    resolveArchivistPut(
      createJsonResponse({ roleName: 'ARCHIVIST', permissionCodes: ['BOOK_VIEW', 'BOOK_MANAGE'] }),
    );
    await waitFor(() => {
      expect(screen.getAllByText('Chưa lưu')).toHaveLength(2);
    });
    expect(archivistBookManage).toBeEnabled();
    expect(librarianBookManage).toBeDisabled();

    // LIBRARIAN hoàn tất sau.
    resolveLibrarianPut(
      createJsonResponse({ roleName: 'LIBRARIAN', permissionCodes: ['BOOK_VIEW', 'BOOK_MANAGE'] }),
    );
    await waitFor(() => {
      expect(screen.getAllByText('Chưa lưu')).toHaveLength(1);
    });

    // ADMIN vẫn giữ nguyên bản nháp chưa lưu.
    expect(adminBookView).not.toBeChecked();
    expect(librarianBookManage).toBeChecked();
    expect(archivistBookManage).toBeChecked();
    expect(refreshPermissions).toHaveBeenCalledTimes(2);

    const putCalls = fetchMock.mock.calls.filter(([, init]) => init?.method === 'PUT');
    expect(putCalls).toHaveLength(2);
    expect(JSON.parse(putCalls[0][1].body)).toEqual({
      permissionCodes: ['BOOK_VIEW', 'BOOK_MANAGE'],
    });
    expect(JSON.parse(putCalls[1][1].body)).toEqual({
      permissionCodes: ['BOOK_VIEW', 'BOOK_MANAGE'],
    });
  });

  // FR-07, FR-04: lỗi lưu 500 hiện "Không lưu được phân quyền" và giữ lựa chọn; lỗi 403 không hiện thêm thông báo thứ hai ngoài ApiFeedbackBridge.
  it('giữ lựa chọn khi lưu lỗi 500 và không hiện thông báo trùng khi gặp 403', async () => {
    const user = userEvent.setup();
    let putCount = 0;

    globalThis.fetch = vi.fn(async (url, init) => {
      if (url === '/api/roles') {
        return createJsonResponse(SAMPLE_ROLES);
      }
      if (url === '/api/permissions') {
        return createJsonResponse(SAMPLE_PERMISSIONS);
      }
      if (url === '/api/role-permissions') {
        return createJsonResponse(SAMPLE_ROLE_PERMISSIONS);
      }
      if (url === '/api/roles/LIBRARIAN/permissions' && init?.method === 'PUT') {
        putCount += 1;
        if (putCount === 1) {
          return createJsonResponse(
            { status: 403, code: 'FORBIDDEN', message: 'Bạn không có quyền sửa ma trận.' },
            403,
          );
        }
        return createJsonResponse(
          { status: 500, code: 'INTERNAL_ERROR', message: 'Lỗi cơ sở dữ liệu' },
          500,
        );
      }
      throw new Error(`Unexpected request: ${url}`);
    });

    renderPage();

    await waitFor(() => {
      expect(screen.getByText('ADMIN')).toBeInTheDocument();
    });
    await user.click(screen.getByRole('tab', { name: 'Ma trận quyền' }));

    const librarianBookManage = await screen.findByRole('checkbox', {
      name: 'Quản lý sách - LIBRARIAN',
    });
    await user.click(librarianBookManage);

    const librarianSaveBtn = screen.getByRole('button', { name: 'Lưu quyền vai trò LIBRARIAN' });

    // Lần 1 trả 403: chỉ hiện thông báo từ server (qua ApiFeedbackBridge), không hiện thêm thông báo lỗi thứ hai.
    await user.click(librarianSaveBtn);

    await waitFor(() => {
      expect(screen.getAllByText('Bạn không có quyền sửa ma trận.')).toHaveLength(1);
    });
    expect(screen.queryByText('Không lưu được phân quyền')).not.toBeInTheDocument();
    expect(librarianBookManage).toBeChecked();
    expect(screen.getByText('Chưa lưu')).toBeInTheDocument();

    // Lần 2 trả 500: hiện "Không lưu được phân quyền" và giữ nguyên lựa chọn chưa lưu.
    await user.click(librarianSaveBtn);

    await waitFor(() => {
      expect(screen.getByText('Không lưu được phân quyền')).toBeInTheDocument();
    });
    expect(librarianBookManage).toBeChecked();
    expect(screen.getByText('Chưa lưu')).toBeInTheDocument();
  });

  // FR-06, FR-07: chuyển tab giữ bản nháp; thêm vai trò hiện cột trống; xóa vai trò bỏ luôn bản nháp và tạo lại cùng tên không thừa hưởng.
  it('giữ bản nháp khi chuyển tab, thêm vai trò tạo cột trống và xóa rồi tạo lại cùng tên không thừa hưởng bản nháp cũ', async () => {
    const user = userEvent.setup();
    globalThis.fetch = vi.fn(async (url, init) => {
      if (url === '/api/roles' && (!init?.method || init.method === 'GET')) {
        return createJsonResponse(SAMPLE_ROLES);
      }
      if (url === '/api/permissions') {
        return createJsonResponse(SAMPLE_PERMISSIONS);
      }
      if (url === '/api/role-permissions') {
        return createJsonResponse(SAMPLE_ROLE_PERMISSIONS);
      }
      if (url === '/api/roles/ARCHIVIST' && init?.method === 'DELETE') {
        return createJsonResponse(undefined, 204);
      }
      if (url === '/api/roles' && init?.method === 'POST') {
        const body = JSON.parse(init.body);
        return createJsonResponse(
          { name: body.name, description: body.description, system: false },
          201,
        );
      }
      throw new Error(`Unexpected request: ${init?.method} ${url}`);
    });

    renderPage();

    await waitFor(() => {
      expect(screen.getByText('ARCHIVIST')).toBeInTheDocument();
    });

    // Vào tab Ma trận, sửa nháp cả LIBRARIAN và ARCHIVIST.
    await user.click(screen.getByRole('tab', { name: 'Ma trận quyền' }));
    await user.click(await screen.findByRole('checkbox', { name: 'Quản lý sách - LIBRARIAN' }));
    await user.click(screen.getByRole('checkbox', { name: 'Quản lý sách - ARCHIVIST' }));
    expect(screen.getAllByText('Chưa lưu')).toHaveLength(2);

    // Chuyển sang tab Vai trò: xóa ARCHIVIST, tạo mới CATALOGER và tạo lại ARCHIVIST.
    await user.click(screen.getByRole('tab', { name: 'Vai trò' }));
    await user.click(screen.getByRole('button', { name: 'Xóa vai trò ARCHIVIST' }));
    await user.click(await screen.findByRole('button', { name: 'Xóa' }));
    await waitFor(() => {
      expect(screen.queryByText('ARCHIVIST')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Thêm vai trò/i }));
    await user.type(screen.getByLabelText('Tên vai trò'), 'CATALOGER');
    await user.click(screen.getByRole('button', { name: 'Lưu' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Xóa vai trò CATALOGER' })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Thêm vai trò/i }));
    await user.type(screen.getByLabelText('Tên vai trò'), 'ARCHIVIST');
    await user.click(screen.getByRole('button', { name: 'Lưu' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Xóa vai trò ARCHIVIST' })).toBeInTheDocument();
    });

    // Quay lại tab Ma trận: LIBRARIAN còn nguyên bản nháp; CATALOGER và ARCHIVIST mới là cột trống, không thừa hưởng.
    await user.click(screen.getByRole('tab', { name: 'Ma trận quyền' }));

    expect(screen.getByRole('checkbox', { name: 'Quản lý sách - LIBRARIAN' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Xem sách - CATALOGER' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Xem sách - ARCHIVIST' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Quản lý sách - ARCHIVIST' })).not.toBeChecked();
    expect(screen.getAllByText('Chưa lưu')).toHaveLength(1);
  }, 20000);

  // FR-07, NFR-09: trạng thái lỗi khi tải ma trận có nút Thử lại và trạng thái rỗng khi danh mục quyền trống.
  it('hiển thị lỗi kèm Thử lại khi tải ma trận thất bại và hiện rỗng khi chưa có quyền', async () => {
    const user = userEvent.setup();
    let matrixAttempt = 0;

    globalThis.fetch = vi.fn(async (url) => {
      if (url === '/api/roles') {
        return createJsonResponse(SAMPLE_ROLES);
      }
      if (url === '/api/permissions') {
        matrixAttempt += 1;
        if (matrixAttempt === 1) {
          return createJsonResponse(
            { status: 500, code: 'INTERNAL_ERROR', message: 'Không tải được quyền' },
            500,
          );
        }
        return createJsonResponse([]);
      }
      if (url === '/api/role-permissions') {
        return createJsonResponse([]);
      }
      throw new Error(`Unexpected URL: ${url}`);
    });

    renderPage();
    await waitFor(() => {
      expect(screen.getByText('ADMIN')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: 'Ma trận quyền' }));

    await waitFor(() => {
      expect(screen.getByText('Không thể tải ma trận quyền')).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: 'Thử lại' }));

    await waitFor(() => {
      expect(screen.getByText('Chưa có danh mục quyền nào.')).toBeInTheDocument();
    });
  });

  // FR-07, FR-05, TC-07-07: đổi quyền và lưu cập nhật lại /api/me để menu/route đổi ngay (mất ROLE_MANAGE -> 403), và tải lại trang thấy ma trận đúng như đã lưu.
  it('lưu quyền tải lại /api/me làm đổi menu/403 ngay và tải lại trang giữ đúng ma trận đã lưu (TC-07-07)', async () => {
    const user = userEvent.setup();
    let persistedLibrarianPerms = ['ROLE_MANAGE', 'BOOK_VIEW'];
    let currentUserPerms = ['ROLE_MANAGE', 'BOOK_VIEW'];

    const mockKc = {
      authenticated: true,
      token: 'valid-token',
      init: vi.fn().mockResolvedValue(true),
      updateToken: vi.fn().mockResolvedValue(false),
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    };
    const keycloakService = createKeycloakService({
      createKeycloak: () => mockKc,
      fetchImpl: vi.fn().mockResolvedValue({ ok: true, status: 200 }),
    });

    globalThis.fetch = vi.fn(async (url, init) => {
      if (url === '/api/me') {
        return createJsonResponse({
          id: 'u-lib',
          username: 'thuthu',
          email: 'thuthu@example.com',
          fullName: 'Thủ thư quản trị',
          roles: ['LIBRARIAN'],
          permissions: currentUserPerms,
          reader: null,
        });
      }
      if (url === '/api/roles') {
        return createJsonResponse(SAMPLE_ROLES);
      }
      if (url === '/api/permissions') {
        return createJsonResponse(SAMPLE_PERMISSIONS);
      }
      if (url === '/api/role-permissions') {
        return createJsonResponse([
          { roleName: 'ADMIN', permissionCodes: ['ROLE_MANAGE'] },
          { roleName: 'LIBRARIAN', permissionCodes: persistedLibrarianPerms },
          { roleName: 'ARCHIVIST', permissionCodes: [] },
        ]);
      }
      if (url === '/api/roles/LIBRARIAN/permissions' && init?.method === 'PUT') {
        const body = JSON.parse(init.body);
        persistedLibrarianPerms = body.permissionCodes;
        currentUserPerms = body.permissionCodes;
        return createJsonResponse({
          roleName: 'LIBRARIAN',
          permissionCodes: persistedLibrarianPerms,
        });
      }
      throw new Error(`Unexpected request: ${init?.method} ${url}`);
    });

    const { unmount } = render(
      <ConfigProvider locale={viVN} theme={TEST_THEME}>
        <AntdApp>
          <ApiFeedbackBridge />
          <AuthProvider keycloakService={keycloakService}>
            <MemoryRouter initialEntries={['/quan-tri/vai-tro']}>
              <AppRoutes />
            </MemoryRouter>
          </AuthProvider>
        </AntdApp>
      </ConfigProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'Vai trò và quyền' })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: 'Ma trận quyền' }));
    const librarianRoleManage = await screen.findByRole('checkbox', {
      name: 'Quản lý vai trò và quyền - LIBRARIAN',
    });
    const librarianBookManage = screen.getByRole('checkbox', {
      name: 'Quản lý sách - LIBRARIAN',
    });

    // Bỏ ROLE_MANAGE và thêm BOOK_MANAGE cho LIBRARIAN rồi lưu.
    await user.click(librarianRoleManage);
    await user.click(librarianBookManage);
    await user.click(screen.getByRole('button', { name: 'Lưu quyền vai trò LIBRARIAN' }));

    // Vì người dùng vừa mất ROLE_MANAGE, /api/me tải lại ngay: menu ẩn "Vai trò và quyền" và ProtectedRoute hiện 403.
    await waitFor(() => {
      expect(screen.getByText('403')).toBeInTheDocument();
    });
    expect(screen.queryByRole('link', { name: 'Vai trò và quyền' })).not.toBeInTheDocument();

    unmount();

    // Tải lại trang (với tài khoản Admin có ROLE_MANAGE): ma trận hiển thị đúng quyền đã lưu của LIBRARIAN.
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('LIBRARIAN')).toBeInTheDocument();
    });
    await user.click(screen.getByRole('tab', { name: 'Ma trận quyền' }));

    const savedBookManage = await screen.findByRole('checkbox', {
      name: 'Quản lý sách - LIBRARIAN',
    });
    expect(savedBookManage).toBeChecked();
    expect(
      screen.getByRole('checkbox', { name: 'Quản lý vai trò và quyền - LIBRARIAN' }),
    ).not.toBeChecked();
  });
});
