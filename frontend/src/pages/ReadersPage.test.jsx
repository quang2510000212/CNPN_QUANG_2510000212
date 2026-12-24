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
import { ReadersPage } from './ReadersPage';

function createJsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => JSON.stringify(data),
  };
}

function renderReadersRoute(permissions = ['READER_VIEW']) {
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
                  <ProtectedRoute permission="READER_VIEW">
                    <ReadersPage />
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

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  // FR-20, FR-05, TC-20-01, SCR-09: thiếu quyền READER_VIEW nhận 403 không gọi API; có READER_VIEW thấy đủ cột, nhãn tiếng Việt và chưa có nút Xuất Excel hay nút ghi.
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
    expect(screen.queryByRole('button', { name: /Xuất Excel/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Thêm độc giả/i })).not.toBeInTheDocument();
  });

  // FR-20, TC-20-01, SCR-09: ô từ khóa không gọi API theo từng phím; phân trang server gửi page từ 0; đổi bộ lọc hoặc sắp xếp từ trang 2 phải về trang 1.
  it('không gọi API theo từng phím, phân trang server và về trang 1 khi đổi bộ lọc hoặc sắp xếp (TC-20-01)', async () => {
    const user = userEvent.setup();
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
    const user = userEvent.setup();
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
    const user = userEvent.setup();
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
    const user = userEvent.setup();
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
});
