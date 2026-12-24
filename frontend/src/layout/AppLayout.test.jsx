import { describe, expect, it } from 'vitest';
import { render, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { GUEST_AUTH_STATE } from '../auth/authContext';
import { AuthProvider } from '../auth/AuthProvider';
import { appTheme } from '../theme/themeConfig';
import { AppLayout } from './AppLayout';

function renderAppLayout(authOverrides) {
  return render(
    <ConfigProvider locale={viVN} theme={appTheme}>
      <AuthProvider
        value={{
          ...GUEST_AUTH_STATE,
          isAuthenticated: true,
          ...authOverrides,
        }}
      >
        <MemoryRouter initialEntries={['/tai-khoan']}>
          <AppLayout>
            <div>Nội dung</div>
          </AppLayout>
        </MemoryRouter>
      </AuthProvider>
    </ConfigProvider>,
  );
}

describe('AppLayout tên hiển thị ở đầu trang (FR-23)', () => {
  // FR-23: vì PUT /api/me/profile chỉ đổi reader.fullName mà không đổi fullName từ token, đầu trang phải ưu tiên account.reader.fullName, rồi user.fullName, rồi username.
  it('ưu tiên account.reader.fullName, sau đó user.fullName, cuối cùng username', () => {
    const { unmount: unmountWithReader } = renderAppLayout({
      account: {
        id: 'u-1',
        username: 'docgia01',
        fullName: 'Tên từ token',
        reader: { id: 12, fullName: 'Tên trong hồ sơ' },
      },
      user: {
        id: 'u-1',
        username: 'docgia01',
        fullName: 'Tên từ token',
      },
    });

    let header = document.querySelector('.app-header');
    expect(within(header).getByText('Tên trong hồ sơ')).toBeInTheDocument();
    expect(within(header).queryByText('Tên từ token')).not.toBeInTheDocument();
    unmountWithReader();

    const { unmount: unmountWithoutReader } = renderAppLayout({
      account: {
        id: 'u-2',
        username: 'admin01',
        fullName: 'Quản trị viên A',
        reader: null,
      },
      user: {
        id: 'u-2',
        username: 'admin01',
        fullName: 'Quản trị viên A',
      },
    });

    header = document.querySelector('.app-header');
    expect(within(header).getByText('Quản trị viên A')).toBeInTheDocument();
    expect(within(header).queryByText('admin01')).not.toBeInTheDocument();
    unmountWithoutReader();

    renderAppLayout({
      account: {
        id: 'u-3',
        username: 'user03',
        fullName: '',
        reader: null,
      },
      user: {
        id: 'u-3',
        username: 'user03',
        fullName: '',
      },
    });

    header = document.querySelector('.app-header');
    expect(within(header).getByText('user03')).toBeInTheDocument();
  });
});
