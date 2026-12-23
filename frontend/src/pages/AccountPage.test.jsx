import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { ApiError } from '../api/apiClient';
import { GUEST_AUTH_STATE } from '../auth/authContext';
import { AuthProvider } from '../auth/AuthProvider';
import { appTheme } from '../theme/themeConfig';
import {
  formatDateVn,
  getLocalIsoDate,
  getReaderCardStatus,
  isCardExpired,
} from '../utils/accountFormatters';
import { AccountPage } from './AccountPage';

function renderAccountPage(authOverrides) {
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
          <AccountPage />
        </MemoryRouter>
      </AuthProvider>
    </ConfigProvider>,
  );
}

describe('AccountPage và định dạng hồ sơ (FR-03)', () => {
  // FR-03: định dạng ngày dd/MM/yyyy trực tiếp từ chuỗi ISO, không bị lệch múi giờ; chỉ coi là hết hạn khi hạn trước hôm nay.
  it('định dạng ngày dd/MM/yyyy không lệch múi giờ và xét hết hạn đúng theo mốc ngày hôm nay', () => {
    expect(formatDateVn('2027-01-05')).toBe('05/01/2027');
    expect(isCardExpired('2026-12-22', '2026-12-23')).toBe(true);
    expect(isCardExpired('2026-12-23', '2026-12-23')).toBe(false);
    expect(isCardExpired('2026-12-24', '2026-12-23')).toBe(false);

    expect(
      getReaderCardStatus({ status: 'ACTIVE', cardExpiryDate: '2026-12-22' }, '2026-12-23'),
    ).toMatchObject({ label: 'Hết hạn', isExpired: true });
    expect(
      getReaderCardStatus({ status: 'ACTIVE', cardExpiryDate: '2026-12-23' }, '2026-12-23'),
    ).toMatchObject({ label: 'Đang hoạt động', isExpired: false });
    expect(
      getReaderCardStatus({ status: 'LOCKED', cardExpiryDate: '2027-12-23' }, '2026-12-23'),
    ).toMatchObject({ label: 'Đã khóa', isExpired: false });
  });

  // FR-03, SCR-05: hiển thị đầy đủ thông tin hồ sơ sinh viên còn hạn, chỉ có tab Hồ sơ và không có form sửa ở Sprint 1.
  it('hiển thị hồ sơ sinh viên đang hoạt động dạng chỉ xem với duy nhất tab Hồ sơ', () => {
    const todayIso = getLocalIsoDate(new Date());

    renderAccountPage({
      account: {
        id: 'u-1',
        username: 'docgia01',
        email: 'docgia01@example.com',
        fullName: 'Nguyễn An (Tài khoản)',
        roles: ['READER'],
        permissions: ['LOAN_VIEW_OWN'],
        reader: {
          id: 12,
          cardNumber: 'DG000012',
          fullName: 'Nguyễn An',
          email: 'docgia01@example.com',
          phone: null,
          type: 'STUDENT',
          cardExpiryDate: todayIso,
          status: 'ACTIVE',
        },
      },
    });

    expect(screen.getByRole('tab', { name: 'Hồ sơ' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Thông báo' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lưu hồ sơ' })).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();

    // Ưu tiên reader.fullName so với account.fullName; hiển thị số điện thoại trống là "Chưa cập nhật".
    expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    expect(screen.queryByText('Nguyễn An (Tài khoản)')).not.toBeInTheDocument();
    expect(screen.getByText('docgia01@example.com')).toBeInTheDocument();
    expect(screen.getByText('Độc giả')).toBeInTheDocument();
    expect(screen.getByText('DG000012')).toHaveStyle({ whiteSpace: 'nowrap' });
    expect(screen.getByText('Sinh viên')).toBeInTheDocument();
    expect(screen.getByText('Số điện thoại')).toBeInTheDocument();
    expect(screen.getByText('Chưa cập nhật')).toBeInTheDocument();
    expect(screen.getByText(formatDateVn(todayIso))).toHaveStyle({ whiteSpace: 'nowrap' });
    expect(screen.getByText('Đang hoạt động')).toBeInTheDocument();

    // FR-03, CQ2-30: cả hai bảng Descriptions chỉ có tối đa 2 cột ở màn hình rộng, không rơi về mặc định 3 cột của antd.
    const rows = document.querySelectorAll('.ant-descriptions-row');
    expect(rows.length).toBeGreaterThan(0);
    rows.forEach((row) => {
      const contentCells = row.querySelectorAll('td.ant-descriptions-item-content');
      expect(contentCells.length).toBeLessThanOrEqual(2);
    });
  });

  // FR-03: nhãn loại LECTURER là Giảng viên, trạng thái thẻ LOCKED là Đã khóa, vai trò hệ thống dùng nhãn tiếng Việt và vai trò khác hiện nguyên tên.
  it('hiển thị đúng nhãn giảng viên, thẻ bị khóa và nhãn các vai trò hệ thống lẫn vai trò tùy chỉnh', () => {
    renderAccountPage({
      account: {
        id: 'u-2',
        username: 'staff01',
        email: 'staff01@example.com',
        fullName: 'Trần Bình',
        roles: ['ADMIN', 'LIBRARIAN', 'ARCHIVIST'],
        permissions: ['ROLE_MANAGE'],
        reader: {
          id: 15,
          cardNumber: 'DG000015',
          fullName: 'Trần Bình',
          email: 'staff01@example.com',
          phone: '0901234567',
          type: 'LECTURER',
          cardExpiryDate: '2099-05-10',
          status: 'LOCKED',
        },
      },
    });

    expect(screen.getByText('Giảng viên')).toBeInTheDocument();
    expect(screen.getByText('0901234567')).toBeInTheDocument();
    expect(screen.getByText('10/05/2099')).toBeInTheDocument();
    expect(screen.getByText('Đã khóa')).toBeInTheDocument();
    expect(screen.getByText('Quản trị viên')).toBeInTheDocument();
    expect(screen.getByText('Thủ thư')).toBeInTheDocument();
    expect(screen.getByText('ARCHIVIST')).toBeInTheDocument();
  });

  // FR-03: thẻ ACTIVE nhưng có hạn thẻ trước hôm nay phải hiển thị trạng thái Hết hạn.
  it('hiển thị trạng thái Hết hạn khi thẻ ACTIVE có ngày hết hạn trước hôm nay', () => {
    renderAccountPage({
      account: {
        id: 'u-3',
        username: 'docgia02',
        email: 'docgia02@example.com',
        fullName: 'Lê Chi',
        roles: ['READER'],
        permissions: ['LOAN_VIEW_OWN'],
        reader: {
          id: 20,
          cardNumber: 'DG000020',
          fullName: 'Lê Chi',
          email: 'docgia02@example.com',
          phone: null,
          type: 'STUDENT',
          cardExpiryDate: '2020-01-15',
          status: 'ACTIVE',
        },
      },
    });

    expect(screen.getByText('15/01/2020')).toBeInTheDocument();
    expect(screen.getByText('Hết hạn')).toBeInTheDocument();
  });

  // FR-03, SCR-05: tài khoản không có hồ sơ độc giả (ví dụ quản trị viên) phải hiển thị thông báo rõ ràng và ẩn khối thẻ.
  it('hiển thị thông báo không có hồ sơ độc giả khi reader là null', () => {
    renderAccountPage({
      account: {
        id: 'u-4',
        username: 'admin',
        email: 'admin@example.com',
        fullName: 'Quản trị',
        roles: ['ADMIN'],
        permissions: ['ROLE_MANAGE'],
        reader: null,
      },
    });

    expect(screen.getByText('Tài khoản của bạn không có hồ sơ độc giả')).toBeInTheDocument();
    expect(screen.queryByText('Hồ sơ độc giả')).not.toBeInTheDocument();
  });

  // FR-03, CH-07, SCR-05: khi trùng email đã gắn tài khoản khác (EMAIL_IN_USE), phải thông báo liên hệ thủ thư.
  it('hiển thị cảnh báo liên hệ thủ thư khi readerIssue là EMAIL_IN_USE', () => {
    renderAccountPage({
      account: {
        id: 'u-5',
        username: 'docgia03',
        email: 'trung@example.com',
        fullName: 'Phạm Dũng',
        roles: ['READER'],
        permissions: ['LOAN_VIEW_OWN'],
        reader: null,
        readerIssue: 'EMAIL_IN_USE',
      },
    });

    expect(
      screen.getByText('Email này đã gắn với hồ sơ khác, vui lòng liên hệ thủ thư'),
    ).toBeInTheDocument();
  });

  // FR-03, NFR-09: khi GET /api/me thất bại phải hiện khối lỗi kèm nút Thử lại gọi reloadAccount.
  it('hiển thị lỗi kèm nút Thử lại khi tải GET /api/me thất bại', async () => {
    const user = userEvent.setup();
    const reloadAccount = vi.fn();

    renderAccountPage({
      account: null,
      accountError: new ApiError({
        status: 500,
        code: 'INTERNAL_ERROR',
        message: 'Không thể kết nối cơ sở dữ liệu.',
      }),
      reloadAccount,
    });

    expect(screen.getByText('Không thể tải thông tin tài khoản')).toBeInTheDocument();
    expect(screen.getByText('Không thể kết nối cơ sở dữ liệu.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(reloadAccount).toHaveBeenCalledTimes(1);
  });
});
