import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { GUEST_AUTH_STATE } from './auth/authContext';
import { AuthProvider } from './auth/AuthProvider';
import { appTheme } from './theme/themeConfig';
import { AppRoutes } from './App';

function renderAtRoute(initialPath, authValue = GUEST_AUTH_STATE) {
  return render(
    <ConfigProvider locale={viVN} theme={appTheme}>
      <AuthProvider value={authValue}>
        <MemoryRouter initialEntries={[initialPath]}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    </ConfigProvider>,
  );
}

describe('AppRoutes', () => {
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

  // FR-05: người đã đăng nhập chỉ thấy các mục đã triển khai ở Sprint 1, chưa hiện Vai trò và quyền dù có ROLE_MANAGE.
  it('hiển thị đúng các mục đã có cho người đăng nhập và ẩn các mục chưa triển khai', () => {
    renderAtRoute('/tai-khoan', {
      ...GUEST_AUTH_STATE,
      isAuthenticated: true,
      permissions: ['ROLE_MANAGE', 'BOOK_VIEW'],
      account: {
        id: 'u-1',
        username: 'admin',
        email: 'admin@example.com',
        fullName: 'Quản trị hệ thống',
        roles: ['ADMIN'],
        permissions: ['ROLE_MANAGE', 'BOOK_VIEW'],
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

    expect(screen.getByRole('link', { name: 'Trang chủ' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tra cứu sách' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tài khoản và thông báo' })).toBeInTheDocument();
    expect(screen.queryByText('Quản trị')).not.toBeInTheDocument();
    expect(screen.queryByText('Vai trò và quyền')).not.toBeInTheDocument();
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
