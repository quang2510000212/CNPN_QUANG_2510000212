import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { GUEST_AUTH_STATE } from './auth/authContext';
import { AuthProvider } from './auth/AuthProvider';
import { appTheme } from './theme/themeConfig';
import { AppRoutes } from './App';

function renderAtRoute(initialPath, authValue = GUEST_AUTH_STATE) {
  return render(
    <ConfigProvider locale={viVN} theme={appTheme}>
      <AntdApp>
        <AuthProvider value={authValue}>
          <MemoryRouter initialEntries={[initialPath]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </AntdApp>
    </ConfigProvider>,
  );
}

describe('AppRoutes', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  // 04-thiet-ke-ui mục 1, FR-05: truy cập đường dẫn không tồn tại phải hiển thị trang 404 kèm nút về trang chủ.
  it('hiển thị trang 404 khi truy cập route không tồn tại', () => {
    renderAtRoute('/duong-dan-khong-ton-tai');

    expect(screen.getByText('404')).toBeInTheDocument();
    expect(screen.getByText('Trang bạn tìm không tồn tại.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Về trang chủ' })).toBeInTheDocument();
  });

  // FR-05, NFR-08, SCR-02, SCR-03: khung mặc định ở trạng thái khách chỉ hiện Trang chủ và Tra cứu sách.
  it('hiển thị menu khách chỉ gồm Trang chủ, Tra cứu sách và link bỏ qua nội dung', () => {
    renderAtRoute('/');

    expect(screen.getByRole('link', { name: 'Bỏ qua tới nội dung' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Trang chủ' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tra cứu sách' })).toBeInTheDocument();
    expect(screen.queryByText('Tài khoản và thông báo')).not.toBeInTheDocument();
    expect(screen.queryByText('Quản lý sách')).not.toBeInTheDocument();
    expect(screen.queryByText('Quản trị')).not.toBeInTheDocument();
  });

  // FR-05, TC-05-02, SCR-16: người đã đăng nhập nhưng thiếu quyền ROLE_MANAGE vào thẳng /quan-tri/vai-tro phải thấy 403 và không thấy mục menu Quản trị.
  it('hiển thị trang 403 khi người thiếu quyền ROLE_MANAGE truy cập thẳng /quan-tri/vai-tro (TC-05-02)', () => {
    renderAtRoute('/quan-tri/vai-tro', {
      ...GUEST_AUTH_STATE,
      isAuthenticated: true,
      permissions: ['BOOK_VIEW', 'LOAN_VIEW_OWN'],
      account: {
        id: 'u-2',
        username: 'thuthu01',
        email: 'thuthu01@example.com',
        fullName: 'Thủ thư',
        roles: ['LIBRARIAN'],
        permissions: ['BOOK_VIEW', 'LOAN_VIEW_OWN'],
        reader: null,
      },
      user: {
        id: 'u-2',
        username: 'thuthu01',
        email: 'thuthu01@example.com',
        fullName: 'Thủ thư',
        roles: ['LIBRARIAN'],
      },
    });

    expect(screen.getByText('403')).toBeInTheDocument();
    expect(screen.getByText('Bạn không có quyền truy cập trang này.')).toBeInTheDocument();
    expect(screen.queryByText('Quản trị')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Vai trò và quyền' })).not.toBeInTheDocument();
  });

  // FR-05, FR-06, SCR-16: người có quyền ROLE_MANAGE truy cập thẳng /quan-tri/vai-tro thấy nhóm Quản trị mở sẵn và vào được trang Vai trò và quyền.
  it('mở sẵn nhóm Quản trị và hiển thị trang Vai trò và quyền khi có quyền ROLE_MANAGE', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      text: async () =>
        JSON.stringify([{ name: 'ADMIN', description: 'Quản trị hệ thống', system: true }]),
    });

    renderAtRoute('/quan-tri/vai-tro', {
      ...GUEST_AUTH_STATE,
      isAuthenticated: true,
      permissions: ['ROLE_MANAGE', 'USER_MANAGE'],
      account: {
        id: 'u-1',
        username: 'admin',
        email: 'admin@example.com',
        fullName: 'Quản trị hệ thống',
        roles: ['ADMIN'],
        permissions: ['ROLE_MANAGE', 'USER_MANAGE'],
        reader: null,
      },
      user: {
        id: 'u-1',
        username: 'admin',
        email: 'admin@example.com',
        fullName: 'Quản trị hệ thống',
        roles: ['ADMIN'],
      },
    });

    expect(screen.getByText('Quản trị')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Vai trò và quyền' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Người dùng' })).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('ADMIN')).toBeInTheDocument();
    });
  });

  // FR-05, FR-03: khách truy cập thẳng /tai-khoan phải được chuyển sang đăng nhập thay vì vào màn hình hồ sơ.
  it('chuyển sang đăng nhập khi khách truy cập trực tiếp /tai-khoan', () => {
    const login = vi.fn();

    renderAtRoute('/tai-khoan', {
      ...GUEST_AUTH_STATE,
      isAuthenticated: false,
      login,
    });

    expect(login).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Hồ sơ độc giả')).not.toBeInTheDocument();
  });
});
