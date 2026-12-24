import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { GUEST_AUTH_STATE } from '../auth/authContext';
import { AuthProvider } from '../auth/AuthProvider';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { appTheme } from '../theme/themeConfig';
import { AUDIT_ACTIONS, AUDIT_ACTION_OPTIONS, getAuditActionLabel } from '../utils/auditActions';
import { AuditLogsPage } from './AuditLogsPage';

function createJsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => JSON.stringify(data),
  };
}

function renderAuditLogsRoute(permissions = ['AUDIT_VIEW']) {
  return render(
    <ConfigProvider
      locale={viVN}
      theme={{ ...appTheme, token: { ...appTheme.token, motion: false } }}
    >
      <AntdApp>
        <AuthProvider
          value={{
            ...GUEST_AUTH_STATE,
            isAuthenticated: true,
            permissions,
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
          <MemoryRouter initialEntries={['/quan-tri/nhat-ky']}>
            <Routes>
              <Route
                path="/quan-tri/nhat-ky"
                element={
                  <ProtectedRoute permission="AUDIT_VIEW">
                    <AuditLogsPage />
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

const LOG_PERMISSION = {
  id: 101,
  occurredAt: '2027-01-15T02:30:00Z',
  username: 'admin',
  action: 'PERMISSION_CHANGE',
  entityType: 'ROLE',
  entityId: 'LIBRARIAN',
  detail: 'Cập nhật quyền vai trò LIBRARIAN',
  ipAddress: '127.0.0.1',
};

const LOG_BORROW = {
  id: 102,
  occurredAt: '2027-01-16T07:45:10+07:00',
  username: 'thuthu01',
  action: 'BORROW',
  entityType: 'LOAN',
  entityId: '55',
  detail: 'Lập phiếu mượn #55',
  ipAddress: '10.0.0.5',
};

const SAMPLE_AUDIT_PAGE = {
  items: [LOG_PERMISSION, LOG_BORROW],
  page: 0,
  size: 20,
  totalItems: 2,
  totalPages: 1,
};

const EXPECTED_FR10_ACTIONS = [
  'LOGIN',
  'LOGIN_ERROR',
  'CREATE',
  'UPDATE',
  'DELETE',
  'BORROW',
  'RETURN',
  'RENEW',
  'RESERVE',
  'CANCEL',
  'PAY_FINE',
  'PERMISSION_CHANGE',
  'IMPORT',
  'RESET_PASSWORD',
];

describe('AuditLogsPage (FR-10, TC-10-01, SCR-18)', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  // FR-10, SCR-18: bộ lọc hành động phải khai báo đủ 14 hành động của FR-10 với nhãn tiếng Việt.
  it('khai báo đủ 14 hành động nhật ký theo FR-10 với nhãn tiếng Việt', () => {
    expect(AUDIT_ACTIONS).toHaveLength(14);
    expect(AUDIT_ACTION_OPTIONS).toHaveLength(14);
    expect(AUDIT_ACTIONS.map((item) => item.code)).toEqual(EXPECTED_FR10_ACTIONS);

    for (const code of EXPECTED_FR10_ACTIONS) {
      const label = getAuditActionLabel(code);
      expect(label).toBeTruthy();
      expect(label).not.toBe(code);
    }
  });

  // FR-10, FR-05, TC-10-01, SCR-18: thiếu quyền AUDIT_VIEW nhận 403 không gọi API; có AUDIT_VIEW thấy đủ 7 cột, giờ Việt Nam, chỉ đọc không có nút sửa/xóa.
  it('chặn người thiếu quyền AUDIT_VIEW bằng 403 và hiển thị bảng nhật ký chỉ đọc đủ cột theo giờ Việt Nam (TC-10-01)', async () => {
    const fetchMock = vi.fn().mockResolvedValue(createJsonResponse(SAMPLE_AUDIT_PAGE));
    globalThis.fetch = fetchMock;

    const { unmount } = renderAuditLogsRoute(['USER_MANAGE']);
    expect(screen.getByText('403')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    unmount();

    renderAuditLogsRoute(['AUDIT_VIEW']);

    await waitFor(() => {
      expect(screen.getByText('Cập nhật quyền vai trò LIBRARIAN')).toBeInTheDocument();
    });

    // 2027-01-15T02:30:00Z phải đổi sang giờ Việt Nam (+07:00) thành 15/01/2027 09:30:00.
    expect(screen.getByText('15/01/2027 09:30:00')).toBeInTheDocument();
    expect(screen.getByText('admin')).toBeInTheDocument();
    expect(screen.getByText('Thay đổi phân quyền')).toBeInTheDocument();
    expect(screen.getByText('ROLE')).toBeInTheDocument();
    expect(screen.getByText('LIBRARIAN')).toBeInTheDocument();
    expect(screen.getByText('127.0.0.1')).toBeInTheDocument();

    expect(screen.getByText('16/01/2027 07:45:10')).toBeInTheDocument();
    expect(screen.getByText('Mượn sách')).toBeInTheDocument();
    expect(screen.getByText('Lập phiếu mượn #55')).toBeInTheDocument();

    expect(within(screen.getByRole('table')).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sửa/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Thêm/i })).not.toBeInTheDocument();
  });

  // FR-10, TC-10-01, SCR-18: ô tên đăng nhập không gọi API theo từng phím; lọc theo username, action, khoảng ngày from/to (yyyy-MM-dd) về trang 1; phân trang 20 dòng/trang.
  it('không gọi API theo từng phím, lọc đúng username, action, from/to (yyyy-MM-dd) và phân trang 20 dòng (TC-10-01)', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn((url) => {
      const parsed = new URL(url, 'http://localhost');
      const page = Number(parsed.searchParams.get('page') || 0);
      return Promise.resolve(
        createJsonResponse({
          items: [page === 1 ? LOG_BORROW : LOG_PERMISSION],
          page,
          size: 20,
          totalItems: 25,
          totalPages: 2,
        }),
      );
    });
    globalThis.fetch = fetchMock;

    renderAuditLogsRoute(['AUDIT_VIEW']);

    await waitFor(() => {
      expect(screen.getByText('Cập nhật quyền vai trò LIBRARIAN')).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const initialUrl = new URL(fetchMock.mock.calls[0][0], 'http://localhost');
    expect(initialUrl.searchParams.get('size')).toBe('20');
    expect(initialUrl.searchParams.get('page')).toBe('0');

    await user.click(screen.getByTitle('2'));
    await waitFor(() => {
      expect(screen.getByText('Lập phiếu mượn #55')).toBeInTheDocument();
    });
    expect(new URL(fetchMock.mock.calls[1][0], 'http://localhost').searchParams.get('page')).toBe(
      '1',
    );

    const usernameInput = screen.getByLabelText('Tên đăng nhập');
    await user.type(usernameInput, 'admin');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await user.click(screen.getByRole('button', { name: /Tìm kiếm/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });
    const usernameUrl = new URL(fetchMock.mock.calls[2][0], 'http://localhost');
    expect(usernameUrl.searchParams.get('username')).toBe('admin');
    expect(usernameUrl.searchParams.get('page')).toBe('0');

    const actionSelect = screen.getByRole('combobox', { name: 'Hành động' });
    await user.click(actionSelect);
    await user.type(actionSelect, 'Đặt lại mật khẩu');
    await user.click(await screen.findByTitle('Đặt lại mật khẩu'));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(4);
    });
    const actionUrl = new URL(fetchMock.mock.calls[3][0], 'http://localhost');
    expect(actionUrl.searchParams.get('action')).toBe('RESET_PASSWORD');
    expect(actionUrl.searchParams.get('page')).toBe('0');

    const fromInput = screen.getByLabelText('Từ ngày');
    await user.click(fromInput);
    await user.type(fromInput, '15/01/2027{Enter}');
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(5);
    });
    const fromUrl = new URL(fetchMock.mock.calls[4][0], 'http://localhost');
    expect(fromUrl.searchParams.get('from')).toBe('2027-01-15');
    expect(fromUrl.searchParams.get('page')).toBe('0');

    const toInput = screen.getByLabelText('Đến ngày');
    await user.click(toInput);
    await user.type(toInput, '20/01/2027{Enter}');
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(6);
    });
    const toUrl = new URL(fetchMock.mock.calls[5][0], 'http://localhost');
    expect(toUrl.searchParams.get('from')).toBe('2027-01-15');
    expect(toUrl.searchParams.get('to')).toBe('2027-01-20');
    expect(toUrl.searchParams.get('page')).toBe('0');
  });

  // FR-10, SPRINT-2-FE-chung, NFR-09: phản hồi cũ về muộn không ghi đè kết quả mới; đủ trạng thái lỗi kèm Thử lại, rỗng đúng câu đặc tả và trang 403.
  it('chặn phản hồi cũ về muộn và hiển thị trạng thái lỗi, rỗng, 403 đúng đặc tả', async () => {
    const user = userEvent.setup();
    let resolveSlow;
    let resolveFast;
    globalThis.fetch = vi.fn((url) => {
      const parsed = new URL(url, 'http://localhost');
      if (parsed.searchParams.get('action') === 'BORROW') {
        return new Promise((resolve) => {
          resolveFast = resolve;
        });
      }
      return new Promise((resolve) => {
        resolveSlow = resolve;
      });
    });

    const { unmount } = renderAuditLogsRoute(['AUDIT_VIEW']);
    await waitFor(() => {
      expect(resolveSlow).toBeTypeOf('function');
    });

    await user.click(screen.getByRole('combobox', { name: 'Hành động' }));
    await user.click(await screen.findByTitle('Mượn sách'));

    await waitFor(() => {
      expect(resolveFast).toBeTypeOf('function');
    });

    resolveFast(
      createJsonResponse({
        items: [LOG_BORROW],
        page: 0,
        size: 20,
        totalItems: 1,
        totalPages: 1,
      }),
    );

    await waitFor(() => {
      expect(screen.getByText('Lập phiếu mượn #55')).toBeInTheDocument();
    });

    resolveSlow(
      createJsonResponse({
        items: [LOG_PERMISSION],
        page: 0,
        size: 20,
        totalItems: 1,
        totalPages: 1,
      }),
    );

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.getByText('Lập phiếu mượn #55')).toBeInTheDocument();
    expect(screen.queryByText('Cập nhật quyền vai trò LIBRARIAN')).not.toBeInTheDocument();
    unmount();

    const serverError = { status: 500, code: 'INTERNAL_ERROR', message: 'Lỗi máy chủ' };
    const forbiddenError = { status: 403, code: 'FORBIDDEN', message: 'Thiếu quyền' };
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(createJsonResponse(serverError, 500))
      .mockResolvedValueOnce(
        createJsonResponse({ items: [], page: 0, size: 20, totalItems: 0, totalPages: 0 }),
      )
      .mockResolvedValueOnce(createJsonResponse(forbiddenError, 403));

    const { unmount: unmountRetry } = renderAuditLogsRoute(['AUDIT_VIEW']);
    await waitFor(() => {
      expect(screen.getByText('Không tải được nhật ký hoạt động')).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: 'Thử lại' }));

    await waitFor(() => {
      expect(screen.getByText('Không có bản ghi nhật ký')).toBeInTheDocument();
    });
    unmountRetry();

    renderAuditLogsRoute(['AUDIT_VIEW']);
    await waitFor(() => {
      expect(screen.getByText('403')).toBeInTheDocument();
    });
  });
});
