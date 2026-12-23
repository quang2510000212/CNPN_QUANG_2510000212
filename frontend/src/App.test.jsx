import { describe, expect, it } from 'vitest';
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
  // 04-thiet-ke-ui mục 1: truy cập đường dẫn không tồn tại phải hiển thị trang 404 kèm nút về trang chủ.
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

  // FR-05, SCR-16: khi mở thẳng route con /quan-tri/vai-tro, nhóm cha Quản trị phải mở sẵn trên menu.
  it('mở sẵn nhóm cha Quản trị khi truy cập thẳng /quan-tri/vai-tro', () => {
    renderAtRoute('/quan-tri/vai-tro', {
      ...GUEST_AUTH_STATE,
      isAuthenticated: true,
      permissions: ['ROLE_MANAGE'],
    });

    expect(screen.getByText('Quản trị')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Vai trò và quyền' })).toBeInTheDocument();
  });
});
