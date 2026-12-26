import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { GUEST_AUTH_STATE } from '../auth/authContext';
import { AuthProvider } from '../auth/AuthProvider';
import { appTheme } from '../theme/themeConfig';
import { ProtectedRoute } from './ProtectedRoute';
import { RequirePermission } from './RequirePermission';

function renderWithAuth(ui, authValue, { strict = false } = {}) {
  const tree = (
    <ConfigProvider locale={viVN} theme={appTheme}>
      <AuthProvider value={authValue}>
        <MemoryRouter>{ui}</MemoryRouter>
      </AuthProvider>
    </ConfigProvider>
  );
  return render(strict ? <StrictMode>{tree}</StrictMode> : tree);
}

describe('ProtectedRoute và RequirePermission', () => {
  // FR-05: khi chưa biết trạng thái đăng nhập hoặc đang tải quyền thì phải hiện LoadingState, tuyệt đối không nháy 403.
  it('hiển thị LoadingState và không nháy 403 khi đang khởi tạo đăng nhập hoặc đang tải quyền', () => {
    const { rerender } = renderWithAuth(
      <ProtectedRoute permission="ROLE_MANAGE">
        <div>Nội dung quản trị</div>
      </ProtectedRoute>,
      {
        ...GUEST_AUTH_STATE,
        isInitializing: true,
      },
    );

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByText('403')).not.toBeInTheDocument();
    expect(screen.queryByText('Nội dung quản trị')).not.toBeInTheDocument();

    rerender(
      <ConfigProvider locale={viVN} theme={appTheme}>
        <AuthProvider
          value={{
            ...GUEST_AUTH_STATE,
            isAuthenticated: true,
            isLoadingAccount: true,
            permissions: [],
          }}
        >
          <MemoryRouter>
            <ProtectedRoute permission="ROLE_MANAGE">
              <div>Nội dung quản trị</div>
            </ProtectedRoute>
          </MemoryRouter>
        </AuthProvider>
      </ConfigProvider>,
    );

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByText('403')).not.toBeInTheDocument();
  });

  // FR-05, FR-01: khách vào route bảo vệ được chuyển đăng nhập tự động đúng một lần và vẫn có nút Đăng nhập phòng khi bấm Back (bfcache).
  it('gọi login tự động đúng một lần và hiển thị nút Đăng nhập để bấm lại khi cần', async () => {
    const user = userEvent.setup();
    const login = vi.fn();

    renderWithAuth(
      <ProtectedRoute>
        <div>Trang tài khoản</div>
      </ProtectedRoute>,
      {
        ...GUEST_AUTH_STATE,
        isInitializing: false,
        isAuthenticated: false,
        login,
      },
      { strict: true },
    );

    expect(login).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Trang tài khoản')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument();

    const loginButton = screen.getByRole('button', { name: 'Đăng nhập' });
    await user.click(loginButton);
    expect(login).toHaveBeenCalledTimes(2);
  });

  // FR-05: người đã đăng nhập nhưng thiếu mã quyền của màn hình phải thấy trang 403.
  it('hiển thị trang 403 khi đã đăng nhập nhưng thiếu mã quyền yêu cầu', () => {
    renderWithAuth(
      <ProtectedRoute permission="ROLE_MANAGE">
        <div>Màn hình phân quyền</div>
      </ProtectedRoute>,
      {
        ...GUEST_AUTH_STATE,
        isAuthenticated: true,
        permissions: ['LOAN_VIEW_OWN'],
      },
    );

    expect(screen.getByText('403')).toBeInTheDocument();
    expect(screen.queryByText('Màn hình phân quyền')).not.toBeInTheDocument();
  });

  // FR-05: người đã đăng nhập và đủ mã quyền thì được xem nội dung route bảo vệ.
  it('hiển thị nội dung khi đã đăng nhập và có đủ mã quyền yêu cầu', () => {
    renderWithAuth(
      <ProtectedRoute permission="ROLE_MANAGE">
        <div>Màn hình phân quyền</div>
      </ProtectedRoute>,
      {
        ...GUEST_AUTH_STATE,
        isAuthenticated: true,
        permissions: ['ROLE_MANAGE'],
      },
    );

    expect(screen.getByText('Màn hình phân quyền')).toBeInTheDocument();
    expect(screen.queryByText('403')).not.toBeInTheDocument();
  });

  // FR-05: component RequirePermission ẩn phần tử khi thiếu mã quyền và hiển thị khi có mã quyền.
  it('RequirePermission chỉ hiển thị phần tử con khi người dùng có đúng mã quyền', () => {
    const { rerender } = renderWithAuth(
      <RequirePermission permission="BOOK_MANAGE">
        <button type="button">Thêm sách</button>
      </RequirePermission>,
      {
        ...GUEST_AUTH_STATE,
        isAuthenticated: true,
        permissions: ['BOOK_VIEW'],
      },
    );

    expect(screen.queryByRole('button', { name: 'Thêm sách' })).not.toBeInTheDocument();

    rerender(
      <ConfigProvider locale={viVN} theme={appTheme}>
        <AuthProvider
          value={{
            ...GUEST_AUTH_STATE,
            isAuthenticated: true,
            permissions: ['BOOK_VIEW', 'BOOK_MANAGE'],
          }}
        >
          <MemoryRouter>
            <RequirePermission permission="BOOK_MANAGE">
              <button type="button">Thêm sách</button>
            </RequirePermission>
          </MemoryRouter>
        </AuthProvider>
      </ConfigProvider>,
    );

    expect(screen.getByRole('button', { name: 'Thêm sách' })).toBeInTheDocument();
  });
});
