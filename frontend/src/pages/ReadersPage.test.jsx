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
import { ReadersPage } from './ReadersPage';

function createJsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => JSON.stringify(data),
  };
}

function renderReadersRoute(permissions = ['READER_VIEW'], { protect = true } = {}) {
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
            account: {
              id: 'u-1',
              username: 'thuthu01',
              email: 'thuthu01@example.com',
              fullName: 'Thủ thư',
              roles: ['LIBRARIAN'],
              permissions,
              reader: null,
            },
            user: {
              id: 'u-1',
              username: 'thuthu01',
              email: 'thuthu01@example.com',
              fullName: 'Thủ thư',
              roles: ['LIBRARIAN'],
            },
          }}
        >
          <MemoryRouter initialEntries={['/quan-ly/doc-gia']}>
            <Routes>
              <Route
                path="/quan-ly/doc-gia"
                element={
                  protect ? (
                    <ProtectedRoute permission="READER_VIEW">
                      <ReadersPage />
                    </ProtectedRoute>
                  ) : (
                    <ReadersPage />
                  )
                }
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </AntdApp>
    </ConfigProvider>,
  );
}

const READER_ACTIVE = {
  id: 1,
  cardNumber: 'DG000001',
  fullName: 'Nguyễn An',
  email: 'an@example.com',
  phone: '0901234567',
  type: 'STUDENT',
  cardExpiryDate: '2099-12-31',
  status: 'ACTIVE',
  openLoanCount: 2,
  unpaidFineCount: 0,
};

const READER_LOCKED_EXPIRED = {
  id: 2,
  cardNumber: 'DG000002',
  fullName: 'Trần Bình',
  email: 'binh@example.com',
  phone: null,
  type: 'LECTURER',
  cardExpiryDate: '2020-01-15',
  status: 'LOCKED',
  openLoanCount: 1,
  unpaidFineCount: 3,
};

const SAMPLE_PAGE = {
  items: [READER_ACTIVE, READER_LOCKED_EXPIRED],
  page: 0,
  size: 20,
  totalItems: 2,
  totalPages: 1,
};

describe('ReadersPage (FR-20, TC-20-01, SCR-09)', () => {
  const originalFetch = globalThis.fetch;
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    setForbiddenMutationHandler(null);
    vi.restoreAllMocks();
  });

  // FR-20, FR-22, FR-05, TC-20-01, SCR-09: thiếu quyền READER_VIEW nhận 403 không gọi API; có READER_VIEW thấy đủ cột, nhãn tiếng Việt, nút Xuất Excel và không có nút ghi.
  it('chặn người thiếu quyền READER_VIEW bằng 403 và hiển thị đủ cột độc giả cho người có quyền (TC-20-01)', async () => {
    const fetchMock = vi.fn().mockResolvedValue(createJsonResponse(SAMPLE_PAGE));
    globalThis.fetch = fetchMock;

    const { unmount } = renderReadersRoute(['BOOK_VIEW']);
    expect(screen.getByText('403')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    unmount();

    renderReadersRoute(['READER_VIEW']);

    await waitFor(() => {
      expect(screen.getByText('DG000001')).toBeInTheDocument();
    });

    expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    expect(screen.getByText('an@example.com')).toBeInTheDocument();
    expect(screen.getByText('0901234567')).toBeInTheDocument();
    expect(screen.getByText('Sinh viên')).toBeInTheDocument();
    expect(screen.getByText('31/12/2099')).toBeInTheDocument();
    expect(screen.getByText('Đang hoạt động')).toBeInTheDocument();

    expect(screen.getByText('DG000002')).toBeInTheDocument();
    expect(screen.getByText('Trần Bình')).toBeInTheDocument();
    expect(screen.getByText('Giảng viên')).toBeInTheDocument();
    expect(screen.getByText('15/01/2020')).toBeInTheDocument();
    expect(screen.getByText('Hết hạn')).toBeInTheDocument();
    expect(screen.getByText('Đã khóa')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Xem chi tiết độc giả Nguyễn An' })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Xuất Excel/i })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /Thêm độc giả/i })).not.toBeInTheDocument();
  });

  // FR-20, TC-20-01, SCR-09: ô từ khóa không gọi API theo từng phím; phân trang server gửi page từ 0; đổi bộ lọc hoặc sắp xếp từ trang 2 phải về trang 1.
  it('không gọi API theo từng phím, phân trang server và về trang 1 khi đổi bộ lọc hoặc sắp xếp (TC-20-01)', async () => {
    const user = userEvent.setup({ delay: null });
    const fetchMock = vi.fn((url) => {
      const parsed = new URL(url, 'http://localhost');
      const page = Number(parsed.searchParams.get('page') || 0);
      return Promise.resolve(
        createJsonResponse({
          items: [page === 1 ? READER_LOCKED_EXPIRED : READER_ACTIVE],
          page,
          size: 20,
          totalItems: 25,
          totalPages: 2,
        }),
      );
    });
    globalThis.fetch = fetchMock;

    renderReadersRoute(['READER_VIEW']);

    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await user.click(screen.getByTitle('2'));
    await waitFor(() => {
      expect(screen.getByText('Trần Bình')).toBeInTheDocument();
    });
    expect(new URL(fetchMock.mock.calls[1][0], 'http://localhost').searchParams.get('page')).toBe(
      '1',
    );

    const keywordInput = screen.getByLabelText('Từ khóa tìm kiếm độc giả');
    await user.type(keywordInput, 'DG000001');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await user.click(screen.getByRole('button', { name: /Tìm kiếm/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });
    const searchUrl = new URL(fetchMock.mock.calls[2][0], 'http://localhost');
    expect(searchUrl.searchParams.get('q')).toBe('DG000001');
    expect(searchUrl.searchParams.get('page')).toBe('0');

    await user.click(screen.getByRole('combobox', { name: 'Loại độc giả' }));
    await user.click(await screen.findByTitle('Giảng viên'));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(4);
    });
    const typeUrl = new URL(fetchMock.mock.calls[3][0], 'http://localhost');
    expect(typeUrl.searchParams.get('type')).toBe('LECTURER');
    expect(typeUrl.searchParams.get('page')).toBe('0');

    await user.click(screen.getByRole('combobox', { name: 'Trạng thái thẻ' }));
    await user.click(await screen.findByTitle('Đã khóa'));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(5);
    });
    const statusUrl = new URL(fetchMock.mock.calls[4][0], 'http://localhost');
    expect(statusUrl.searchParams.get('status')).toBe('LOCKED');
    expect(statusUrl.searchParams.get('page')).toBe('0');

    await user.click(screen.getByRole('columnheader', { name: /Họ tên/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(6);
    });
    const sortUrl = new URL(fetchMock.mock.calls[5][0], 'http://localhost');
    expect(sortUrl.searchParams.get('sort')).toBe('fullName,asc');
    expect(sortUrl.searchParams.get('page')).toBe('0');
  });

  // FR-20, TC-20-01, SCR-09: bấm Chi tiết mở Drawer gọi GET /api/readers/{id}, hiện số sách đang mượn và số phạt chưa đóng; đổi độc giả không hiện dữ liệu cũ.
  it('mở Drawer chi tiết từ GET /api/readers/{id} và không hiện dữ liệu độc giả cũ khi đổi dòng (TC-20-01)', async () => {
    const user = userEvent.setup({ delay: null });
    let resolveReaderTwo;
    globalThis.fetch = vi.fn((url) => {
      if (url.startsWith('/api/readers?')) {
        return Promise.resolve(createJsonResponse(SAMPLE_PAGE));
      }
      if (url === '/api/readers/1') {
        return Promise.resolve(createJsonResponse(READER_ACTIVE));
      }
      if (url === '/api/readers/2') {
        return new Promise((resolve) => {
          resolveReaderTwo = resolve;
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    renderReadersRoute(['READER_VIEW']);

    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Xem chi tiết độc giả Nguyễn An' }));

    const drawer = await screen.findByRole('dialog');
    await waitFor(() => {
      expect(within(drawer).getByText('Số sách đang mượn')).toBeInTheDocument();
    });
    expect(within(drawer).getByText('Nguyễn An')).toBeInTheDocument();
    expect(within(drawer).getByText('2')).toBeInTheDocument();
    expect(within(drawer).getByText('Số khoản phạt chưa đóng')).toBeInTheDocument();

    await user.click(within(drawer).getByRole('button', { name: 'Đóng' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Xem chi tiết độc giả Trần Bình' }));
    const nextDrawer = await screen.findByRole('dialog');
    expect(
      within(nextDrawer).getByRole('status', { name: 'Đang tải chi tiết độc giả' }),
    ).toBeInTheDocument();
    expect(within(nextDrawer).queryByText('Nguyễn An')).not.toBeInTheDocument();

    resolveReaderTwo(createJsonResponse(READER_LOCKED_EXPIRED));

    await waitFor(() => {
      expect(within(nextDrawer).getByText('Trần Bình')).toBeInTheDocument();
    });
    expect(within(nextDrawer).getByText('3')).toBeInTheDocument();
    expect(within(nextDrawer).getByText('Chưa cập nhật')).toBeInTheDocument();
  });

  // FR-20, SPRINT-2-FE-chung: phản hồi cũ về muộn không được ghi đè kết quả lọc mới hơn.
  it('không để phản hồi cũ về muộn ghi đè kết quả lọc mới hơn', async () => {
    const user = userEvent.setup({ delay: null });
    let resolveSlow;
    let resolveFast;

    globalThis.fetch = vi.fn((url) => {
      const parsed = new URL(url, 'http://localhost');
      if (parsed.searchParams.get('status') === 'LOCKED') {
        return new Promise((resolve) => {
          resolveFast = resolve;
        });
      }
      return new Promise((resolve) => {
        resolveSlow = resolve;
      });
    });

    renderReadersRoute(['READER_VIEW']);

    await waitFor(() => {
      expect(resolveSlow).toBeTypeOf('function');
    });

    await user.click(screen.getByRole('combobox', { name: 'Trạng thái thẻ' }));
    await user.click(await screen.findByTitle('Đã khóa'));

    await waitFor(() => {
      expect(resolveFast).toBeTypeOf('function');
    });

    resolveFast(
      createJsonResponse({
        items: [READER_LOCKED_EXPIRED],
        page: 0,
        size: 20,
        totalItems: 1,
        totalPages: 1,
      }),
    );

    await waitFor(() => {
      expect(screen.getByText('Trần Bình')).toBeInTheDocument();
    });

    resolveSlow(
      createJsonResponse({
        items: [READER_ACTIVE],
        page: 0,
        size: 20,
        totalItems: 1,
        totalPages: 1,
      }),
    );

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.getByText('Trần Bình')).toBeInTheDocument();
    expect(screen.queryByText('Nguyễn An')).not.toBeInTheDocument();
  });

  // FR-20, NFR-09, SCR-09: đủ trạng thái lỗi kèm Thử lại, rỗng đúng câu đặc tả và trang 403 khi API trả 403.
  it('hiển thị trạng thái lỗi kèm Thử lại, trạng thái rỗng và trang 403 khi API trả 403', async () => {
    const user = userEvent.setup({ delay: null });
    const serverError = { status: 500, code: 'INTERNAL_ERROR', message: 'Lỗi máy chủ' };
    const forbiddenError = { status: 403, code: 'FORBIDDEN', message: 'Thiếu quyền' };

    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(createJsonResponse(serverError, 500))
      .mockResolvedValueOnce(
        createJsonResponse({ items: [], page: 0, size: 20, totalItems: 0, totalPages: 0 }),
      )
      .mockResolvedValueOnce(createJsonResponse(forbiddenError, 403));

    const { unmount } = renderReadersRoute(['READER_VIEW']);

    await waitFor(() => {
      expect(screen.getByText('Không tải được danh sách độc giả')).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: 'Thử lại' }));

    await waitFor(() => {
      expect(screen.getByText('Không có độc giả phù hợp')).toBeInTheDocument();
    });
    unmount();

    renderReadersRoute(['READER_VIEW']);
    await waitFor(() => {
      expect(screen.getByText('403')).toBeInTheDocument();
    });
  });

  // FR-21, FR-05, TC-21-01, SCR-09: chỉ có READER_VIEW không thấy nút ghi; có READER_MANAGE thấy đủ nút thêm, sửa, gia hạn, khóa, mở khóa.
  it('ẩn toàn bộ nút ghi khi chỉ có READER_VIEW và hiện đủ khi có READER_MANAGE (TC-21-01)', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(createJsonResponse(SAMPLE_PAGE));

    const { unmount } = renderReadersRoute(['READER_VIEW']);
    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });

    expect(screen.queryByRole('button', { name: /Thêm độc giả/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sửa độc giả/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Gia hạn thẻ độc giả/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Khóa thẻ độc giả/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Mở khóa thẻ độc giả/i })).not.toBeInTheDocument();
    unmount();

    renderReadersRoute(['READER_VIEW', 'READER_MANAGE']);
    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });

    expect(screen.getByRole('button', { name: /Thêm độc giả/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Sửa độc giả Nguyễn An' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Gia hạn thẻ độc giả Nguyễn An' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Khóa thẻ độc giả Nguyễn An' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Mở khóa thẻ độc giả Trần Bình' })).toBeEnabled();
  });

  // FR-21, TC-21-01, SCR-09: thêm độc giả chặn hạn thẻ quá khứ, hiện 409 trùng email và errors[].field dưới đúng trường, giữ dữ liệu, chặn bấm Lưu đúp.
  it('thêm độc giả kiểm tra hạn thẻ, hiện lỗi 409/field dưới đúng trường và chặn bấm Lưu đúp (TC-21-01)', async () => {
    const user = userEvent.setup({ delay: null });
    let resolveCreate;
    const createPromise = new Promise((resolve) => {
      resolveCreate = resolve;
    });
    const conflictError = {
      status: 409,
      code: 'CONFLICT',
      message: 'Email đã được sử dụng',
      errors: [],
    };
    const fieldError = {
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Dữ liệu không hợp lệ',
      errors: [{ field: 'phone', code: 'INVALID_PHONE', message: 'Số điện thoại không hợp lệ' }],
    };

    let postAttempt = 0;
    const fetchMock = vi.fn((url, options = {}) => {
      if (options.method === 'POST' && url === '/api/readers') {
        postAttempt += 1;
        if (postAttempt === 1) {
          return Promise.resolve(createJsonResponse(conflictError, 409));
        }
        if (postAttempt === 2) {
          return Promise.resolve(createJsonResponse(fieldError, 400));
        }
        return createPromise;
      }
      return Promise.resolve(createJsonResponse(SAMPLE_PAGE));
    });
    globalThis.fetch = fetchMock;

    renderReadersRoute(['READER_VIEW', 'READER_MANAGE']);

    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Thêm độc giả/i }));
    const dialog = await screen.findByRole('dialog');

    const nameInput = within(dialog).getByLabelText('Họ tên');
    const emailInput = within(dialog).getByLabelText('Email');
    const phoneInput = within(dialog).getByLabelText('Số điện thoại');
    const expiryInput = within(dialog).getByLabelText('Hạn thẻ');
    const saveButton = within(dialog).getByRole('button', { name: 'Lưu' });

    await user.type(nameInput, 'Lê Cúc');
    await user.type(emailInput, 'cuc@example.com');
    await user.type(expiryInput, '01/01/2020{Enter}');
    await user.click(saveButton);

    await waitFor(() => {
      const expiryError = within(dialog).getByText(
        /(Vui lòng chọn hạn thẻ|Hạn thẻ không được ở quá khứ)/,
      );
      expect(expiryError).toBeInTheDocument();
    });
    expect(postAttempt).toBe(0);

    await user.clear(expiryInput);
    await user.type(expiryInput, '31/12/2099{Enter}');
    await user.click(saveButton);

    await waitFor(() => {
      expect(within(dialog).getByText('Email đã được sử dụng')).toBeInTheDocument();
    });
    expect(nameInput).toHaveValue('Lê Cúc');
    expect(emailInput).toHaveValue('cuc@example.com');

    await user.type(phoneInput, 'abc');
    await user.click(saveButton);
    await waitFor(() => {
      expect(within(dialog).getByText('Số điện thoại không hợp lệ')).toBeInTheDocument();
    });
    expect(phoneInput).toHaveValue('abc');

    await user.clear(phoneInput);
    await user.click(saveButton);
    await user.click(saveButton);

    await waitFor(() => {
      expect(postAttempt).toBe(3);
    });
    expect(saveButton).toBeDisabled();

    const postCall = fetchMock.mock.calls.filter(([, opts]) => opts?.method === 'POST')[2];
    expect(JSON.parse(postCall[1].body)).toEqual({
      fullName: 'Lê Cúc',
      email: 'cuc@example.com',
      phone: null,
      type: 'STUDENT',
      cardExpiryDate: '2099-12-31',
    });

    resolveCreate(
      createJsonResponse(
        {
          ...READER_ACTIVE,
          id: 3,
          cardNumber: 'DG000003',
          fullName: 'Lê Cúc',
          email: 'cuc@example.com',
          phone: null,
        },
        201,
      ),
    );

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  // FR-21, SCR-09: form sửa độc giả không có hạn thẻ và chỉ gửi họ tên, email, SĐT, loại.
  it('mở form sửa độc giả không có trường hạn thẻ và gửi PUT đúng payload', async () => {
    const user = userEvent.setup({ delay: null });
    const updatedReader = { ...READER_ACTIVE, fullName: 'Nguyễn An Mới' };
    const fetchMock = vi.fn((url, options = {}) => {
      if (options.method === 'PUT' && url === '/api/readers/1') {
        return Promise.resolve(createJsonResponse(updatedReader));
      }
      return Promise.resolve(createJsonResponse(SAMPLE_PAGE));
    });
    globalThis.fetch = fetchMock;

    renderReadersRoute(['READER_VIEW', 'READER_MANAGE']);

    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Sửa độc giả Nguyễn An' }));
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).queryByLabelText('Hạn thẻ')).not.toBeInTheDocument();
    const nameInput = within(dialog).getByLabelText('Họ tên');
    expect(nameInput).toHaveValue('Nguyễn An');

    await user.clear(nameInput);
    await user.type(nameInput, 'Nguyễn An Mới');
    await user.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    const putCall = fetchMock.mock.calls.find(([, opts]) => opts?.method === 'PUT');
    expect(putCall[0]).toBe('/api/readers/1');
    expect(JSON.parse(putCall[1].body)).toEqual({
      fullName: 'Nguyễn An Mới',
      email: 'an@example.com',
      phone: '0901234567',
      type: 'STUDENT',
    });
  });

  // FR-21, FR-23: form độc giả dùng chung quy tắc SĐT tối đa 20 ký tự, không gửi API khi vượt giới hạn.
  it('chặn số điện thoại 21 ký tự trên form độc giả bằng câu lỗi dùng chung mà không gọi API', async () => {
    const user = userEvent.setup({ delay: null });
    const fetchMock = vi.fn().mockResolvedValue(createJsonResponse(SAMPLE_PAGE));
    globalThis.fetch = fetchMock;

    renderReadersRoute(['READER_VIEW', 'READER_MANAGE']);

    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Sửa độc giả Nguyễn An' }));
    const dialog = await screen.findByRole('dialog');
    const phoneInput = within(dialog).getByLabelText('Số điện thoại');

    await user.clear(phoneInput);
    await user.type(phoneInput, '0'.repeat(21));
    await user.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    await waitFor(() => {
      expect(within(dialog).getByText('Số điện thoại không hợp lệ')).toBeInTheDocument();
    });
    expect(fetchMock.mock.calls.some(([, opts]) => opts?.method === 'PUT')).toBe(false);
  });

  // FR-21, SCR-09: gia hạn thẻ chỉ nhận số nguyên từ 1 đến 48 tháng và gọi POST /api/readers/{id}/extend-card.
  it('kiểm tra số tháng nguyên 1–48 khi gia hạn thẻ và gửi POST extend-card', async () => {
    const user = userEvent.setup({ delay: null });
    let extendCalls = 0;
    const fetchMock = vi.fn((url, options = {}) => {
      if (options.method === 'POST' && url === '/api/readers/1/extend-card') {
        extendCalls += 1;
        return Promise.resolve(createJsonResponse(READER_ACTIVE));
      }
      return Promise.resolve(createJsonResponse(SAMPLE_PAGE));
    });
    globalThis.fetch = fetchMock;

    renderReadersRoute(['READER_VIEW', 'READER_MANAGE']);

    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Gia hạn thẻ độc giả Nguyễn An' }));
    const dialog = await screen.findByRole('dialog');
    const monthsInput = within(dialog).getByLabelText('Số tháng gia hạn');
    const saveButton = within(dialog).getByRole('button', { name: 'Lưu' });

    await user.clear(monthsInput);
    await user.type(monthsInput, '49');
    await user.click(saveButton);
    await waitFor(() => {
      expect(
        within(dialog).getByText('Số tháng gia hạn phải là số nguyên từ 1 đến 48.'),
      ).toBeInTheDocument();
    });
    expect(extendCalls).toBe(0);

    await user.clear(monthsInput);
    await user.type(monthsInput, '1.5');
    await user.click(saveButton);
    await waitFor(() => {
      expect(
        within(dialog).getByText('Số tháng gia hạn phải là số nguyên từ 1 đến 48.'),
      ).toBeInTheDocument();
    });
    expect(extendCalls).toBe(0);

    await user.clear(monthsInput);
    await user.type(monthsInput, '6');
    await user.click(saveButton);

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(extendCalls).toBe(1);
    const extendCall = fetchMock.mock.calls.find(([, opts]) => opts?.method === 'POST');
    expect(JSON.parse(extendCall[1].body)).toEqual({ months: 6 });
  });

  // FR-21, FR-04, SPRINT-2-FE-chung: khóa/mở khóa đều có Popconfirm; 403 khi ghi không báo trùng; khóa dòng cuối của trang 2 tự lùi về trang 1.
  it('xác nhận khóa/mở khóa, không báo trùng khi 403 và tự lùi trang khi trang cuối hết dòng', async () => {
    const user = userEvent.setup({ delay: null });
    const forbiddenError = {
      status: 403,
      code: 'FORBIDDEN',
      message: 'Bạn không có quyền khóa thẻ độc giả.',
    };

    const unlockedReader = { ...READER_LOCKED_EXPIRED, status: 'ACTIVE' };
    const lockedReader = { ...READER_ACTIVE, status: 'LOCKED' };
    let statusPutCount = 0;
    let isReaderLockedOnPageTwo = false;
    const fetchMock = vi.fn((url, options = {}) => {
      if (options.method === 'PUT' && url === '/api/readers/2/status') {
        statusPutCount += 1;
        if (statusPutCount === 1) {
          return Promise.resolve(createJsonResponse(forbiddenError, 403));
        }
        isReaderLockedOnPageTwo = true;
        return Promise.resolve(createJsonResponse(unlockedReader));
      }
      if (options.method === 'PUT' && url === '/api/readers/1/status') {
        return Promise.resolve(createJsonResponse(lockedReader));
      }
      const parsed = new URL(url, 'http://localhost');
      const page = Number(parsed.searchParams.get('page') || 0);
      if (page === 1) {
        return Promise.resolve(
          createJsonResponse({
            items: isReaderLockedOnPageTwo ? [] : [READER_LOCKED_EXPIRED],
            page: 1,
            size: 20,
            totalItems: isReaderLockedOnPageTwo ? 20 : 21,
            totalPages: isReaderLockedOnPageTwo ? 1 : 2,
          }),
        );
      }
      return Promise.resolve(
        createJsonResponse({
          items: [READER_ACTIVE],
          page: 0,
          size: 20,
          totalItems: isReaderLockedOnPageTwo ? 20 : 21,
          totalPages: isReaderLockedOnPageTwo ? 1 : 2,
        }),
      );
    });
    globalThis.fetch = fetchMock;

    renderReadersRoute(['READER_VIEW', 'READER_MANAGE']);

    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });

    await user.click(screen.getByTitle('2'));
    await waitFor(() => {
      expect(screen.getByText('Trần Bình')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Mở khóa thẻ độc giả Trần Bình' }));
    await user.click(await screen.findByRole('button', { name: 'Mở khóa' }));

    await waitFor(() => {
      expect(screen.getAllByText('Bạn không có quyền khóa thẻ độc giả.')).toHaveLength(1);
    });

    await user.click(screen.getByRole('button', { name: 'Mở khóa thẻ độc giả Trần Bình' }));
    await user.click(await screen.findByRole('button', { name: 'Mở khóa' }));

    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });

    const getUrls = fetchMock.mock.calls
      .filter(([, opts]) => !opts?.method || opts.method === 'GET')
      .map(([callUrl]) => new URL(callUrl, 'http://localhost').searchParams.get('page'));
    expect(getUrls[getUrls.length - 1]).toBe('0');

    await user.click(screen.getByRole('button', { name: 'Khóa thẻ độc giả Nguyễn An' }));
    expect(fetchMock.mock.calls.some(([url]) => url === '/api/readers/1/status')).toBe(false);
    await user.click(await screen.findByRole('button', { name: 'Khóa' }));
    await waitFor(() => {
      expect(fetchMock.mock.calls.some(([url]) => url === '/api/readers/1/status')).toBe(true);
    });
  });

  // FR-22, FR-05, SCR-09: nút Xuất Excel độc giả chỉ hiện khi có READER_VIEW; thiếu READER_VIEW không hiện nút, chỉ có READER_VIEW vẫn hiện nút dù không có READER_MANAGE.
  it('ẩn Xuất Excel khi thiếu READER_VIEW và hiện khi chỉ có READER_VIEW (FR-22)', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(createJsonResponse(SAMPLE_PAGE));

    const { unmount } = renderReadersRoute(['READER_MANAGE'], { protect: false });
    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Thêm độc giả/i })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /Xuất Excel/i })).not.toBeInTheDocument();
    unmount();

    renderReadersRoute(['READER_VIEW']);
    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Xuất Excel/i })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /Thêm độc giả/i })).not.toBeInTheDocument();
  });

  // FR-22, SCR-09: Xuất Excel phải gửi bộ lọc đang áp dụng (q, type, status), bỏ chữ đang gõ dở và không gửi page/size/sort.
  it('Xuất Excel gửi bộ lọc áp dụng, bỏ chữ gõ dở và page/size/sort (FR-22)', async () => {
    const user = userEvent.setup({ delay: null });
    URL.createObjectURL = vi.fn().mockReturnValue('blob:readers-export');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    let exportedUrl = null;
    const fetchMock = vi.fn((url) => {
      if (url.startsWith('/api/readers/export')) {
        exportedUrl = url;
        return Promise.resolve({
          ok: true,
          status: 200,
          headers: new Headers({ 'content-disposition': 'attachment; filename="readers.xlsx"' }),
          blob: async () => new Blob(['xlsx']),
          text: async () => '',
        });
      }
      const parsed = new URL(url, 'http://localhost');
      const page = Number(parsed.searchParams.get('page') || 0);
      return Promise.resolve(
        createJsonResponse({
          items: [page === 1 ? READER_LOCKED_EXPIRED : READER_ACTIVE],
          page,
          size: 20,
          totalItems: 25,
          totalPages: 2,
        }),
      );
    });
    globalThis.fetch = fetchMock;

    renderReadersRoute(['READER_VIEW']);

    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });

    const keywordInput = screen.getByLabelText('Từ khóa tìm kiếm độc giả');
    await user.type(keywordInput, 'DG000002');
    await user.click(screen.getByRole('button', { name: /Tìm kiếm/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    await user.click(screen.getByRole('combobox', { name: 'Loại độc giả' }));
    await user.click(await screen.findByTitle('Giảng viên'));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    await user.click(screen.getByRole('combobox', { name: 'Trạng thái thẻ' }));
    await user.click(await screen.findByTitle('Đã khóa'));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(4);
    });

    await user.click(screen.getByRole('columnheader', { name: /Họ tên/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(5);
    });

    await user.click(screen.getByTitle('2'));
    await waitFor(() => {
      expect(screen.getByText('Trần Bình')).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(6);

    // Gõ từ khóa mới nhưng chưa bấm Tìm kiếm: Xuất Excel vẫn phải dùng bộ lọc đang áp dụng.
    await user.clear(keywordInput);
    await user.type(keywordInput, 'gõ dở chưa tìm');
    expect(fetchMock).toHaveBeenCalledTimes(6);

    await user.click(screen.getByRole('button', { name: /Xuất Excel/i }));

    await waitFor(() => {
      expect(exportedUrl).not.toBeNull();
      expect(screen.getByRole('button', { name: /Xuất Excel/i })).toBeEnabled();
    });

    const parsedExport = new URL(exportedUrl, 'http://localhost');
    expect(parsedExport.pathname).toBe('/api/readers/export');
    expect(Array.from(parsedExport.searchParams.keys())).toEqual(['q', 'type', 'status']);
    expect(parsedExport.searchParams.get('q')).toBe('DG000002');
    expect(parsedExport.searchParams.get('type')).toBe('LECTURER');
    expect(parsedExport.searchParams.get('status')).toBe('LOCKED');
    expect(parsedExport.searchParams.has('page')).toBe(false);
    expect(parsedExport.searchParams.has('size')).toBe(false);
    expect(parsedExport.searchParams.has('sort')).toBe(false);
  });
});
