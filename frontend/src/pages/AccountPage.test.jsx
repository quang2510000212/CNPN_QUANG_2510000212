import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { ApiError, resetApiAuth, setForbiddenMutationHandler } from '../api/apiClient';
import { GUEST_AUTH_STATE } from '../auth/authContext';
import { AuthProvider } from '../auth/AuthProvider';
import { createKeycloakService } from '../auth/keycloakService';
import { ApiFeedbackBridge } from '../components/ApiFeedbackBridge';
import { AppLayout } from '../layout/AppLayout';
import { appTheme } from '../theme/themeConfig';
import {
  formatDateVn,
  getLocalIsoDate,
  getReaderCardStatus,
  isCardExpired,
} from '../utils/accountFormatters';
import { AccountPage } from './AccountPage';

const MISSING_PHONE_WARNING =
  'Bạn chưa có số điện thoại. Vui lòng bổ sung để thư viện liên hệ khi cần.';

function createJsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => JSON.stringify(data),
  };
}

function buildAccountPageTree(authOverrides) {
  return (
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
            ...authOverrides,
          }}
        >
          <MemoryRouter initialEntries={['/tai-khoan']}>
            <AccountPage />
          </MemoryRouter>
        </AuthProvider>
      </AntdApp>
    </ConfigProvider>
  );
}

function renderAccountPage(authOverrides) {
  return render(buildAccountPageTree(authOverrides));
}

function createStudentAccount(readerOverrides = {}, accountOverrides = {}) {
  return {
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
      cardExpiryDate: '2099-12-31',
      status: 'ACTIVE',
      ...readerOverrides,
    },
    ...accountOverrides,
  };
}

describe('AccountPage và định dạng hồ sơ (FR-03, FR-23)', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    setForbiddenMutationHandler(null);
    resetApiAuth();
    vi.restoreAllMocks();
  });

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

  // FR-03, FR-23, SCR-05: khi có reader, hiện form sửa họ tên và SĐT kèm cảnh báo thiếu SĐT; mã thẻ, loại, hạn thẻ, trạng thái, email, vai trò chỉ đọc và không lặp lại họ tên/SĐT bên cạnh form.
  it('hiển thị hồ sơ sinh viên với form sửa họ tên/SĐT, cảnh báo thiếu SĐT và không lặp lại trường chỉ đọc', () => {
    const todayIso = getLocalIsoDate(new Date());

    renderAccountPage({
      account: createStudentAccount({ cardExpiryDate: todayIso, phone: null }),
    });

    expect(screen.getByRole('tab', { name: 'Hồ sơ' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Thông báo' })).not.toBeInTheDocument();

    // Chỉ có đúng 2 ô nhập là Họ tên và Số điện thoại; các trường khác chỉ đọc.
    expect(screen.getAllByRole('textbox')).toHaveLength(2);
    expect(screen.getByLabelText('Họ tên')).toHaveValue('Nguyễn An');
    expect(screen.getByLabelText('Số điện thoại')).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Lưu hồ sơ' })).toBeEnabled();
    expect(screen.getByText(MISSING_PHONE_WARNING)).toBeInTheDocument();

    expect(screen.queryByText('Nguyễn An (Tài khoản)')).not.toBeInTheDocument();
    expect(screen.getByText('docgia01@example.com')).toBeInTheDocument();
    expect(screen.getByText('Độc giả')).toBeInTheDocument();
    expect(screen.getByText('DG000012')).toHaveStyle({ whiteSpace: 'nowrap' });
    expect(screen.getByText('Sinh viên')).toBeInTheDocument();
    expect(screen.getByText(formatDateVn(todayIso))).toHaveStyle({ whiteSpace: 'nowrap' });
    expect(screen.getByText('Đang hoạt động')).toBeInTheDocument();

    // Không lặp lại Họ tên hay Số điện thoại dạng chỉ đọc trong các bảng Descriptions.
    const descriptionLabels = Array.from(
      document.querySelectorAll('.ant-descriptions-item-label'),
    ).map((node) => node.textContent?.trim());
    expect(descriptionLabels).not.toContain('Họ tên');
    expect(descriptionLabels).not.toContain('Số điện thoại');

    // FR-03, CQ2-30: cả hai bảng Descriptions chỉ có tối đa 2 cột ở màn hình rộng, không rơi về mặc định 3 cột của antd.
    const rows = document.querySelectorAll('.ant-descriptions-row');
    expect(rows.length).toBeGreaterThan(0);
    rows.forEach((row) => {
      const contentCells = row.querySelectorAll('td.ant-descriptions-item-content');
      expect(contentCells.length).toBeLessThanOrEqual(2);
    });
  });

  // FR-03, FR-23: nhãn loại LECTURER là Giảng viên, trạng thái thẻ LOCKED là Đã khóa, đã có SĐT thì không hiện cảnh báo thiếu SĐT.
  it('hiển thị đúng nhãn giảng viên, thẻ bị khóa, ẩn cảnh báo thiếu SĐT khi đã có số và hiện nhãn các vai trò', () => {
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
    expect(screen.getByLabelText('Số điện thoại')).toHaveValue('0901234567');
    expect(screen.queryByText(MISSING_PHONE_WARNING)).not.toBeInTheDocument();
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

  // FR-03, FR-23, SCR-05: tài khoản không có hồ sơ độc giả phải hiện thông báo rõ ràng và ẩn hoàn toàn khối thẻ cùng form sửa.
  it('hiển thị thông báo không có hồ sơ độc giả và ẩn form sửa khi reader là null', () => {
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
    expect(screen.queryByRole('button', { name: 'Lưu hồ sơ' })).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  // FR-03, FR-23, CH-07, SCR-05: khi trùng email đã gắn tài khoản khác (EMAIL_IN_USE), phải báo liên hệ thủ thư và ẩn form sửa.
  it('hiển thị cảnh báo liên hệ thủ thư và ẩn form sửa khi readerIssue là EMAIL_IN_USE', () => {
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
    expect(screen.queryByRole('button', { name: 'Lưu hồ sơ' })).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  // FR-03, NFR-09: khi GET /api/me thất bại phải hiện khối lỗi kèm nút Thử lại gọi reloadAccount.
  it('hiển thị lỗi kèm nút Thử lại khi tải GET /api/me thất bại', async () => {
    const user = userEvent.setup({ delay: null });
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

  // FR-23, SCR-05: kiểm tra họ tên bắt buộc (<= 255), điện thoại tối đa 20 ký tự không kiểm tra định dạng; vi phạm không gọi API.
  it('chặn họ tên trống, quá 255 ký tự hoặc SĐT 21 ký tự không gọi API, nhưng cho phép SĐT 20 ký tự không cần đúng định dạng', async () => {
    const user = userEvent.setup({ delay: null });
    const fetchMock = vi.fn().mockResolvedValue(
      createJsonResponse({
        ...createStudentAccount().reader,
        fullName: 'Nguyễn An',
        phone: '0123-456-789 ext 123',
      }),
    );
    globalThis.fetch = fetchMock;

    renderAccountPage({
      account: createStudentAccount(),
      refreshPermissions: vi.fn().mockResolvedValue(null),
    });

    const nameInput = screen.getByLabelText('Họ tên');
    const phoneInput = screen.getByLabelText('Số điện thoại');
    const saveButton = screen.getByRole('button', { name: 'Lưu hồ sơ' });

    await user.clear(nameInput);
    await user.type(nameInput, '   ');
    await user.click(saveButton);
    await waitFor(() => {
      expect(screen.getByText('Vui lòng nhập họ tên.')).toBeInTheDocument();
    });
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.change(nameInput, { target: { value: 'a'.repeat(256) } });
    await user.click(saveButton);
    await waitFor(() => {
      expect(screen.getByText('Họ tên không được vượt quá 255 ký tự.')).toBeInTheDocument();
    });
    expect(fetchMock).not.toHaveBeenCalled();

    await user.clear(nameInput);
    await user.type(nameInput, 'Nguyễn An');
    await user.type(phoneInput, '0'.repeat(21));
    await user.click(saveButton);
    await waitFor(() => {
      expect(screen.getByText('Số điện thoại không hợp lệ')).toBeInTheDocument();
    });
    expect(fetchMock).not.toHaveBeenCalled();

    await user.clear(phoneInput);
    await user.type(phoneInput, '0123-456-789 ext 123');
    await user.click(saveButton);
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      fullName: 'Nguyễn An',
      phone: '0123-456-789 ext 123',
    });
  });

  // FR-23, SCR-05: lưu thành công chỉ gửi fullName, phone (cắt khoảng trắng, rỗng -> null), hiện "Đã cập nhật hồ sơ" và gọi refreshPermissions.
  it('lưu hồ sơ thành công chỉ gửi fullName và phone, hiện thông báo và gọi refreshPermissions', async () => {
    const user = userEvent.setup({ delay: null });
    const refreshPermissions = vi.fn().mockResolvedValue(null);
    const reloadAccount = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue(
      createJsonResponse({
        ...createStudentAccount().reader,
        fullName: 'Nguyễn Bình',
        phone: null,
      }),
    );
    globalThis.fetch = fetchMock;

    renderAccountPage({
      account: createStudentAccount({ phone: '0901234567' }),
      refreshPermissions,
      reloadAccount,
    });

    const nameInput = screen.getByLabelText('Họ tên');
    const phoneInput = screen.getByLabelText('Số điện thoại');

    await user.clear(nameInput);
    await user.type(nameInput, '  Nguyễn Bình  ');
    await user.clear(phoneInput);
    await user.type(phoneInput, '   ');
    await user.click(screen.getByRole('button', { name: 'Lưu hồ sơ' }));

    await waitFor(() => {
      expect(screen.getByText('Đã cập nhật hồ sơ')).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/me/profile');
    expect(init.method).toBe('PUT');
    const payload = JSON.parse(init.body);
    expect(Object.keys(payload).sort()).toEqual(['fullName', 'phone']);
    expect(payload).toEqual({ fullName: 'Nguyễn Bình', phone: null });
    expect(refreshPermissions).toHaveBeenCalledTimes(1);
    expect(reloadAccount).not.toHaveBeenCalled();
  });

  // FR-23, SCR-05: lỗi server theo trường hiện đúng dưới ô tương ứng và giữ nguyên dữ liệu người dùng đang nhập.
  it('hiển thị lỗi server theo trường dưới đúng ô fullName và phone, giữ nguyên dữ liệu đang nhập', async () => {
    const user = userEvent.setup({ delay: null });
    const fetchMock = vi.fn().mockResolvedValue(
      createJsonResponse(
        {
          status: 400,
          code: 'VALIDATION_ERROR',
          message: 'Dữ liệu không hợp lệ',
          errors: [
            { field: 'fullName', code: 'INVALID_NAME', message: 'Họ tên không hợp lệ từ server' },
            { field: 'phone', code: 'INVALID_PHONE', message: 'Số điện thoại bị từ chối' },
          ],
        },
        400,
      ),
    );
    globalThis.fetch = fetchMock;

    renderAccountPage({
      account: createStudentAccount(),
      refreshPermissions: vi.fn(),
    });

    const nameInput = screen.getByLabelText('Họ tên');
    const phoneInput = screen.getByLabelText('Số điện thoại');

    await user.clear(nameInput);
    await user.type(nameInput, 'Tên Đang Nhập');
    await user.type(phoneInput, '090999');
    await user.click(screen.getByRole('button', { name: 'Lưu hồ sơ' }));

    const nameFormItem = nameInput.closest('.ant-form-item');
    const phoneFormItem = phoneInput.closest('.ant-form-item');

    await waitFor(() => {
      expect(within(nameFormItem).getByText('Họ tên không hợp lệ từ server')).toBeInTheDocument();
      expect(within(phoneFormItem).getByText('Số điện thoại bị từ chối')).toBeInTheDocument();
    });
    expect(nameInput).toHaveValue('Tên Đang Nhập');
    expect(phoneInput).toHaveValue('090999');
  });

  // FR-23, FR-04: lỗi không theo trường hiện message và mọi errors[].message; 403 không báo trùng; 404 báo lỗi và tải lại tài khoản.
  it('xử lý lỗi không theo trường đầy đủ, không báo trùng khi 403 và tải lại tài khoản khi 404', async () => {
    const user = userEvent.setup({ delay: null });
    const refreshPermissions = vi.fn().mockResolvedValue(null);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        createJsonResponse(
          {
            status: 400,
            code: 'PROFILE_ERROR',
            message: 'Không cập nhật được hồ sơ',
            errors: [
              { field: null, code: 'REASON_1', message: 'Lý do thứ nhất' },
              { field: null, code: 'REASON_2', message: 'Lý do thứ hai' },
            ],
          },
          400,
        ),
      )
      .mockResolvedValueOnce(
        createJsonResponse(
          {
            status: 403,
            code: 'FORBIDDEN',
            message: 'Bạn không có quyền sửa hồ sơ này.',
            errors: [],
          },
          403,
        ),
      )
      .mockResolvedValueOnce(
        createJsonResponse(
          {
            status: 404,
            code: 'NOT_FOUND',
            message: 'Không tìm thấy hồ sơ độc giả.',
            errors: [],
          },
          404,
        ),
      );
    globalThis.fetch = fetchMock;

    renderAccountPage({
      account: createStudentAccount(),
      refreshPermissions,
    });

    const nameInput = screen.getByLabelText('Họ tên');
    const saveButton = screen.getByRole('button', { name: 'Lưu hồ sơ' });

    await user.clear(nameInput);
    await user.type(nameInput, 'Nguyễn Giữ Lại');
    await user.click(saveButton);

    await waitFor(() => {
      expect(
        screen.getByText('Không cập nhật được hồ sơ: Lý do thứ nhất; Lý do thứ hai'),
      ).toBeInTheDocument();
      expect(saveButton).toBeEnabled();
    });
    expect(nameInput).toHaveValue('Nguyễn Giữ Lại');

    await user.click(saveButton);
    await waitFor(() => {
      expect(screen.getAllByText('Bạn không có quyền sửa hồ sơ này.')).toHaveLength(1);
      expect(saveButton).toBeEnabled();
    });
    expect(refreshPermissions).not.toHaveBeenCalled();

    await user.click(saveButton);
    await waitFor(() => {
      expect(screen.getByText('Không tìm thấy hồ sơ độc giả.')).toBeInTheDocument();
      expect(refreshPermissions).toHaveBeenCalledTimes(1);
    });
  });

  // FR-23: bấm đúp nút "Lưu hồ sơ" chỉ gọi PUT /api/me/profile đúng một lần và vô hiệu nút trong lúc chờ.
  it('chặn bấm đúp nút Lưu hồ sơ bằng ref và trạng thái loading để chỉ gọi API một lần', async () => {
    let resolvePut;
    const putPromise = new Promise((resolve) => {
      resolvePut = resolve;
    });
    const refreshPermissions = vi.fn().mockResolvedValue(null);
    const fetchMock = vi.fn().mockReturnValue(putPromise);
    globalThis.fetch = fetchMock;

    renderAccountPage({
      account: createStudentAccount(),
      refreshPermissions,
    });

    const saveButton = screen.getByRole('button', { name: 'Lưu hồ sơ' });
    fireEvent.click(saveButton);
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(saveButton).toBeDisabled();
    });

    resolvePut(createJsonResponse(createStudentAccount().reader));

    await waitFor(() => {
      expect(screen.getByText('Đã cập nhật hồ sơ')).toBeInTheDocument();
      expect(saveButton).toBeEnabled();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  // FR-23: khi người dùng đang gõ mà tài khoản được tải lại nền (ví dụ visibilitychange), dữ liệu đang nhập không bị ghi đè.
  it('không ghi đè dữ liệu người dùng đang gõ khi tài khoản được tải lại nền', async () => {
    const user = userEvent.setup({ delay: null });
    const { rerender } = renderAccountPage({
      account: createStudentAccount({ fullName: 'Nguyễn An', phone: null }),
    });

    const nameInput = screen.getByLabelText('Họ tên');
    const phoneInput = screen.getByLabelText('Số điện thoại');

    await user.clear(nameInput);
    await user.type(nameInput, 'Nguyễn An Đang Gõ');
    await user.type(phoneInput, '0909');

    rerender(
      buildAccountPageTree({
        account: createStudentAccount({ fullName: 'Tên Từ Nền', phone: '0911222333' }),
      }),
    );

    expect(nameInput).toHaveValue('Nguyễn An Đang Gõ');
    expect(phoneInput).toHaveValue('0909');
  });

  // FR-23, SCR-05: lưu hồ sơ thành công tải lại /api/me mới qua refreshPermissions và cập nhật tên ở đầu trang theo reader.fullName dù fullName từ token không đổi.
  it('cập nhật tên ở đầu trang theo reader.fullName sau khi lưu hồ sơ với AuthProvider thật', async () => {
    const user = userEvent.setup({ delay: null });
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

    let currentReader = {
      id: 12,
      cardNumber: 'DG000012',
      fullName: 'Nguyễn An',
      email: 'docgia01@example.com',
      phone: null,
      type: 'STUDENT',
      cardExpiryDate: '2099-12-31',
      status: 'ACTIVE',
    };

    const fetchMock = vi.fn((url, options = {}) => {
      if (url === '/api/me' && (!options.method || options.method === 'GET')) {
        return Promise.resolve(
          createJsonResponse({
            id: 'u-1',
            username: 'docgia01',
            email: 'docgia01@example.com',
            fullName: 'Nguyễn An (Token)',
            roles: ['READER'],
            permissions: ['LOAN_VIEW_OWN'],
            reader: { ...currentReader },
          }),
        );
      }
      if (url === '/api/me/profile' && options.method === 'PUT') {
        const body = JSON.parse(options.body);
        currentReader = {
          ...currentReader,
          fullName: body.fullName,
          phone: body.phone,
        };
        return Promise.resolve(createJsonResponse(currentReader));
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });
    globalThis.fetch = fetchMock;

    render(
      <ConfigProvider
        locale={viVN}
        theme={{ ...appTheme, token: { ...appTheme.token, motion: false } }}
      >
        <AntdApp>
          <ApiFeedbackBridge />
          <AuthProvider keycloakService={service}>
            <MemoryRouter initialEntries={['/tai-khoan']}>
              <AppLayout>
                <AccountPage />
              </AppLayout>
            </MemoryRouter>
          </AuthProvider>
        </AntdApp>
      </ConfigProvider>,
    );

    const nameInput = await screen.findByLabelText('Họ tên');
    expect(nameInput).toHaveValue('Nguyễn An');

    const header = document.querySelector('.app-header');
    expect(within(header).getByText('Nguyễn An')).toBeInTheDocument();
    expect(within(header).queryByText('Nguyễn An (Token)')).not.toBeInTheDocument();

    const phoneInput = screen.getByLabelText('Số điện thoại');
    await user.clear(nameInput);
    await user.type(nameInput, 'Nguyễn An Đã Đổi');
    await user.type(phoneInput, '0909888777');
    await user.click(screen.getByRole('button', { name: 'Lưu hồ sơ' }));

    await waitFor(() => {
      expect(screen.getByText('Đã cập nhật hồ sơ')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(within(header).getByText('Nguyễn An Đã Đổi')).toBeInTheDocument();
    });
    expect(within(header).queryByText('Nguyễn An (Token)')).not.toBeInTheDocument();
    expect(screen.queryByText(MISSING_PHONE_WARNING)).not.toBeInTheDocument();

    const meGetCalls = fetchMock.mock.calls.filter(
      ([url, opts]) => url === '/api/me' && (!opts?.method || opts.method === 'GET'),
    );
    expect(meGetCalls).toHaveLength(2);
  });
});
