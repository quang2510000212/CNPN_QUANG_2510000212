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
import { LoansPage } from './LoansPage';

function createJsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => JSON.stringify(data),
  };
}

function renderLoansRoute(permissions = ['LOAN_CREATE'], { protect = true } = {}) {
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
          <MemoryRouter initialEntries={['/muon-tra/phieu']}>
            <Routes>
              <Route
                path="/muon-tra/phieu"
                element={
                  protect ? (
                    <ProtectedRoute permission="LOAN_CREATE">
                      <LoansPage />
                    </ProtectedRoute>
                  ) : (
                    <LoansPage />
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

const LOAN_OVERDUE = {
  id: 101,
  reader: { id: 1, cardNumber: 'DG000001', fullName: 'Nguyễn An' },
  borrowedDate: '2027-01-10',
  createdBy: 'thuthu01',
  status: 'OPEN',
  overdue: true,
  itemCount: 2,
};

const LOAN_RETURNED = {
  id: 102,
  reader: { id: 2, cardNumber: 'DG000002', fullName: 'Trần Bình' },
  borrowedDate: '2027-01-05',
  createdBy: 'thuthu02',
  status: 'RETURNED',
  overdue: false,
  itemCount: 1,
};

const LOAN_101_DETAIL = {
  ...LOAN_OVERDUE,
  items: [
    {
      id: 1001,
      book: { id: 10, title: 'Lập trình Java', coverUrl: null },
      barcode: 'BC-001',
      borrowedDate: '2027-01-10',
      dueDate: '2027-01-24',
      renewalCount: 0,
      returnedAt: null,
      returnCondition: null,
      overdueDays: 3,
    },
    {
      id: 1002,
      book: { id: 11, title: 'Cơ sở dữ liệu', coverUrl: null },
      barcode: 'BC-002',
      borrowedDate: '2027-01-10',
      dueDate: '2027-01-20',
      renewalCount: 1,
      returnedAt: '2027-01-19T10:00:00+07:00',
      returnCondition: 'DAMAGED',
      overdueDays: 0,
    },
  ],
};

const LOAN_102_DETAIL = {
  ...LOAN_RETURNED,
  items: [
    {
      id: 2001,
      book: { id: 12, title: 'Kiến trúc máy tính', coverUrl: null },
      barcode: 'BC-003',
      borrowedDate: '2027-01-05',
      dueDate: '2027-01-19',
      renewalCount: 0,
      returnedAt: '2027-01-15T14:00:00+07:00',
      returnCondition: 'GOOD',
      overdueDays: 0,
    },
  ],
};

const SAMPLE_LOANS_PAGE = {
  items: [LOAN_OVERDUE, LOAN_RETURNED],
  page: 0,
  size: 20,
  totalItems: 2,
  totalPages: 1,
};

const RESERVATION_WAITING = {
  id: 301,
  book: { id: 20, title: 'Giải thuật' },
  reader: { id: 1, cardNumber: 'DG000001', fullName: 'Nguyễn An' },
  queuePosition: 2,
  status: 'WAITING',
  holdUntil: null,
  createdAt: '2027-01-15T02:30:00Z',
};

const RESERVATION_READY_DATE = {
  id: 302,
  book: { id: 21, title: 'Hệ điều hành' },
  reader: { id: 2, cardNumber: 'DG000002', fullName: 'Trần Bình' },
  queuePosition: null,
  status: 'READY',
  holdUntil: '2027-01-18',
  createdAt: '2027-01-14T08:15:00+07:00',
};

const RESERVATION_READY_ISO = {
  id: 303,
  book: { id: 22, title: 'Mạng máy tính' },
  reader: { id: 3, cardNumber: 'DG000003', fullName: 'Lê Cúc' },
  queuePosition: null,
  status: 'READY',
  holdUntil: '2027-01-20T17:00:00+07:00',
  createdAt: '2027-01-16T09:00:00+07:00',
};

const RESERVATIONS_ALL_STATUSES = [
  {
    id: 401,
    book: { id: 31, title: 'Cấu trúc dữ liệu' },
    reader: { id: 11, cardNumber: 'DG000011', fullName: 'Nguyễn Đang Chờ' },
    queuePosition: 1,
    status: 'WAITING',
    holdUntil: '2027-02-01',
    createdAt: '2027-01-10T08:00:00+07:00',
  },
  {
    id: 402,
    book: { id: 32, title: 'Hệ quản trị CSDL' },
    reader: { id: 12, cardNumber: 'DG000012', fullName: 'Trần Sẵn Sàng' },
    queuePosition: 2,
    status: 'READY',
    holdUntil: '2027-02-02',
    createdAt: '2027-01-11T08:00:00+07:00',
  },
  {
    id: 403,
    book: { id: 33, title: 'Trí tuệ nhân tạo' },
    reader: { id: 13, cardNumber: 'DG000013', fullName: 'Lê Đã Nhận' },
    queuePosition: 3,
    status: 'FULFILLED',
    holdUntil: '2027-02-03',
    createdAt: '2027-01-12T08:00:00+07:00',
  },
  {
    id: 404,
    book: { id: 34, title: 'An toàn thông tin' },
    reader: { id: 14, cardNumber: 'DG000014', fullName: 'Phạm Đã Hủy' },
    queuePosition: 4,
    status: 'CANCELLED',
    holdUntil: '2027-02-04',
    createdAt: '2027-01-13T08:00:00+07:00',
  },
  {
    id: 405,
    book: { id: 35, title: 'Kỹ thuật phần mềm' },
    reader: { id: 15, cardNumber: 'DG000015', fullName: 'Hoàng Hết Hạn' },
    queuePosition: 5,
    status: 'EXPIRED',
    holdUntil: '2027-02-05T17:00:00+07:00',
    createdAt: '2027-01-14T08:00:00+07:00',
  },
];

describe('LoansPage (FR-27, SCR-12)', () => {
  const originalFetch = globalThis.fetch;
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    vi.restoreAllMocks();
  });

  // FR-27, FR-39, FR-05, SCR-12: người thiếu quyền LOAN_CREATE nhận 403 không gọi API; người có LOAN_CREATE thấy đủ cột phiếu mượn, nhãn Quá hạn và nút Xuất Excel.
  it('chặn người thiếu quyền LOAN_CREATE bằng 403, hiển thị đủ cột phiếu mượn và nút Xuất Excel', async () => {
    const fetchMock = vi.fn().mockResolvedValue(createJsonResponse(SAMPLE_LOANS_PAGE));
    globalThis.fetch = fetchMock;

    const { unmount } = renderLoansRoute(['BOOK_VIEW']);
    expect(screen.getByText('403')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    unmount();

    renderLoansRoute(['LOAN_CREATE']);

    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });

    expect(screen.getByRole('columnheader', { name: 'Mã phiếu' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Độc giả' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Số sách' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Ngày lập' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Người lập' })).toBeInTheDocument();

    expect(screen.getByText('101')).toBeInTheDocument();
    expect(screen.getByText('DG000001')).toBeInTheDocument();
    expect(screen.getByText('10/01/2027')).toBeInTheDocument();
    expect(screen.getByText('thuthu01')).toBeInTheDocument();
    expect(screen.getByText('Quá hạn')).toBeInTheDocument();

    expect(screen.getByText('102')).toBeInTheDocument();
    expect(screen.getByText('Trần Bình')).toBeInTheDocument();
    expect(screen.getByText('DG000002')).toBeInTheDocument();
    expect(screen.getByText('05/01/2027')).toBeInTheDocument();
    expect(screen.getByText('thuthu02')).toBeInTheDocument();

    const firstUrl = new URL(fetchMock.mock.calls[0][0], 'http://localhost');
    expect(firstUrl.searchParams.get('page')).toBe('0');
    expect(firstUrl.searchParams.get('size')).toBe('20');
    expect(firstUrl.searchParams.has('overdue')).toBe(false);

    expect(screen.getByRole('button', { name: /Xuất Excel/i })).toBeEnabled();
  });

  // FR-27, SCR-12: ô độc giả không gọi API khi mới gõ mà chỉ gọi khi bấm Tìm/Enter; đổi bộ lọc trạng thái hoặc Chỉ phiếu quá hạn từ trang 2 về trang 1 và chỉ gửi overdue=true khi bật.
  it('không gọi API khi mới gõ từ khóa, gửi đúng tham số lọc và đưa về trang 1 khi đổi bộ lọc', async () => {
    const user = userEvent.setup({ delay: null });
    const fetchMock = vi.fn((url) => {
      const parsed = new URL(url, 'http://localhost');
      const page = Number(parsed.searchParams.get('page') || 0);
      return Promise.resolve(
        createJsonResponse({
          items: [page === 1 ? LOAN_RETURNED : LOAN_OVERDUE],
          page,
          size: 20,
          totalItems: 25,
          totalPages: 2,
        }),
      );
    });
    globalThis.fetch = fetchMock;

    renderLoansRoute(['LOAN_CREATE']);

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

    const readerInput = screen.getByLabelText('Tìm độc giả');
    await user.type(readerInput, 'DG000001');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await user.click(screen.getByRole('button', { name: /Tìm/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });
    const searchUrl = new URL(fetchMock.mock.calls[2][0], 'http://localhost');
    expect(searchUrl.searchParams.get('readerQuery')).toBe('DG000001');
    expect(searchUrl.searchParams.get('page')).toBe('0');
    expect(searchUrl.searchParams.has('overdue')).toBe(false);

    await user.click(screen.getByTitle('2'));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(4);
    });

    await user.click(screen.getByRole('combobox', { name: 'Trạng thái phiếu mượn' }));
    await user.click(await screen.findByTitle('Đang mượn'));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(5);
    });
    const statusUrl = new URL(fetchMock.mock.calls[4][0], 'http://localhost');
    expect(statusUrl.searchParams.get('status')).toBe('OPEN');
    expect(statusUrl.searchParams.get('page')).toBe('0');

    await user.click(screen.getByTitle('2'));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(6);
    });

    const overdueCheckbox = screen.getByRole('checkbox', { name: 'Chỉ phiếu quá hạn' });
    await user.click(overdueCheckbox);
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(7);
    });
    const overdueOnUrl = new URL(fetchMock.mock.calls[6][0], 'http://localhost');
    expect(overdueOnUrl.searchParams.get('overdue')).toBe('true');
    expect(overdueOnUrl.searchParams.get('page')).toBe('0');

    await user.click(overdueCheckbox);
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(8);
    });
    const overdueOffUrl = new URL(fetchMock.mock.calls[7][0], 'http://localhost');
    expect(overdueOffUrl.searchParams.has('overdue')).toBe(false);
    expect(overdueOffUrl.searchParams.get('page')).toBe('0');
  });

  // FR-27: phản hồi danh sách phiếu mượn cũ về muộn không được ghi đè kết quả lọc mới hơn.
  it('không để phản hồi cũ về muộn ghi đè kết quả lọc phiếu mượn mới hơn', async () => {
    const user = userEvent.setup({ delay: null });
    let resolveSlow;
    let resolveFast;

    globalThis.fetch = vi.fn((url) => {
      const parsed = new URL(url, 'http://localhost');
      if (parsed.searchParams.get('overdue') === 'true') {
        return new Promise((resolve) => {
          resolveFast = resolve;
        });
      }
      return new Promise((resolve) => {
        resolveSlow = resolve;
      });
    });

    renderLoansRoute(['LOAN_CREATE']);

    await waitFor(() => {
      expect(resolveSlow).toBeTypeOf('function');
    });

    await user.click(screen.getByRole('checkbox', { name: 'Chỉ phiếu quá hạn' }));

    await waitFor(() => {
      expect(resolveFast).toBeTypeOf('function');
    });

    resolveFast(
      createJsonResponse({
        items: [LOAN_OVERDUE],
        page: 0,
        size: 20,
        totalItems: 1,
        totalPages: 1,
      }),
    );

    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });

    resolveSlow(
      createJsonResponse({
        items: [LOAN_RETURNED],
        page: 0,
        size: 20,
        totalItems: 1,
        totalPages: 1,
      }),
    );

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    expect(screen.queryByText('Trần Bình')).not.toBeInTheDocument();
  });

  // FR-27, SCR-12: mở rộng dòng gọi fetchLoan(id), hiện bảng con chi tiết đúng cột/nhãn và xóa chi tiết cũ khi đổi bộ lọc.
  it('mở rộng dòng gọi fetchLoan để hiện chi tiết sách mượn và làm mới khi đổi bộ lọc', async () => {
    const user = userEvent.setup({ delay: null });
    let detailFetchCount = 0;

    globalThis.fetch = vi.fn((url) => {
      if (url === '/api/loans/101') {
        detailFetchCount += 1;
        return Promise.resolve(createJsonResponse(LOAN_101_DETAIL));
      }
      return Promise.resolve(
        createJsonResponse({
          items: [LOAN_OVERDUE],
          page: 0,
          size: 20,
          totalItems: 1,
          totalPages: 1,
        }),
      );
    });

    renderLoansRoute(['LOAN_CREATE']);

    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });
    expect(detailFetchCount).toBe(0);

    await user.click(screen.getByRole('button', { name: 'Xem chi tiết phiếu mượn 101' }));

    await waitFor(() => {
      expect(screen.getByText('Lập trình Java')).toBeInTheDocument();
    });
    expect(detailFetchCount).toBe(1);
    expect(
      screen.getByRole('button', { name: 'Thu gọn chi tiết phiếu mượn 101' }),
    ).toBeInTheDocument();

    expect(screen.getByRole('columnheader', { name: 'Tên sách' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Mã bản sao' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Hạn trả' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Trạng thái' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Tình trạng sách' })).toBeInTheDocument();

    const openItemRow = screen.getByText('Lập trình Java').closest('tr');
    expect(within(openItemRow).getByText('BC-001')).toBeInTheDocument();
    expect(within(openItemRow).getByText('24/01/2027')).toBeInTheDocument();
    expect(within(openItemRow).getByText('Đang mượn')).toBeInTheDocument();
    expect(within(openItemRow).getByText('Quá hạn 3 ngày')).toBeInTheDocument();
    expect(within(openItemRow).getByText('—')).toBeInTheDocument();

    const returnedItemRow = screen.getByText('Cơ sở dữ liệu').closest('tr');
    expect(within(returnedItemRow).getByText('BC-002')).toBeInTheDocument();
    expect(within(returnedItemRow).getByText('20/01/2027')).toBeInTheDocument();
    expect(within(returnedItemRow).getByText('Đã trả')).toBeInTheDocument();
    expect(within(returnedItemRow).getByText('Hư hỏng')).toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: 'Chỉ phiếu quá hạn' }));
    await waitFor(() => {
      expect(screen.queryByText('Lập trình Java')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Xem chi tiết phiếu mượn 101' }));
    await waitFor(() => {
      expect(screen.getByText('Lập trình Java')).toBeInTheDocument();
    });
    expect(detailFetchCount).toBe(2);
  });

  // FR-27, SCR-12: mỗi dòng phiếu mượn có trạng thái tải và lỗi riêng; lỗi ở một dòng không ảnh hưởng dòng khác và bấm Thử lại khôi phục riêng dòng đó.
  it('cô lập lỗi chi tiết theo từng dòng phiếu mượn và cho phép thử lại riêng dòng bị lỗi', async () => {
    const user = userEvent.setup({ delay: null });
    let loan101Calls = 0;
    let loan102Calls = 0;

    globalThis.fetch = vi.fn((url) => {
      if (url === '/api/loans/101') {
        loan101Calls += 1;
        if (loan101Calls === 1) {
          return Promise.resolve(
            createJsonResponse(
              { status: 500, code: 'INTERNAL_ERROR', message: 'Lỗi tải chi tiết 101' },
              500,
            ),
          );
        }
        return Promise.resolve(createJsonResponse(LOAN_101_DETAIL));
      }
      if (url === '/api/loans/102') {
        loan102Calls += 1;
        return Promise.resolve(createJsonResponse(LOAN_102_DETAIL));
      }
      return Promise.resolve(createJsonResponse(SAMPLE_LOANS_PAGE));
    });

    renderLoansRoute(['LOAN_CREATE']);

    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Xem chi tiết phiếu mượn 101' }));
    await user.click(screen.getByRole('button', { name: 'Xem chi tiết phiếu mượn 102' }));

    await waitFor(() => {
      expect(screen.getByText('Lỗi tải chi tiết 101')).toBeInTheDocument();
      expect(screen.getByText('Kiến trúc máy tính')).toBeInTheDocument();
    });
    expect(screen.getByText('Bình thường')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Thử lại' }));

    await waitFor(() => {
      expect(screen.getByText('Lập trình Java')).toBeInTheDocument();
    });
    expect(screen.getByText('Kiến trúc máy tính')).toBeInTheDocument();
    expect(loan101Calls).toBe(2);
    expect(loan102Calls).toBe(1);
  });

  // FR-27, NFR-09, SCR-12: hiển thị đúng câu lỗi kèm Thử lại, câu rỗng nguyên văn và trang 403 khi API phiếu mượn trả 403.
  it('hiển thị trạng thái lỗi kèm Thử lại, rỗng đúng câu đặc tả và 403 khi tải phiếu mượn', async () => {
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

    const { unmount } = renderLoansRoute(['LOAN_CREATE']);

    await waitFor(() => {
      expect(screen.getByText('Không tải được danh sách')).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: 'Thử lại' }));

    await waitFor(() => {
      expect(screen.getByText('Không có phiếu mượn nào')).toBeInTheDocument();
    });
    unmount();

    renderLoansRoute(['LOAN_CREATE']);
    await waitFor(() => {
      expect(screen.getByText('403')).toBeInTheDocument();
    });
  });

  // FR-27, SCR-12: tab Đặt trước lọc trạng thái về trang 1, phân trang server, hiển thị đủ cột kèm hạn giữ dạng ngày và thời điểm ISO, không có nút thao tác hay Xuất Excel.
  it('hiển thị tab Đặt trước đủ cột, hạn giữ dạng ngày và ISO, lọc trạng thái về trang 1 và không có nút thao tác', async () => {
    const user = userEvent.setup({ delay: null });
    const fetchMock = vi.fn((url) => {
      const parsed = new URL(url, 'http://localhost');
      if (parsed.pathname === '/api/loans') {
        return Promise.resolve(
          createJsonResponse({ items: [], page: 0, size: 20, totalItems: 0, totalPages: 0 }),
        );
      }
      if (parsed.pathname === '/api/reservations') {
        const status = parsed.searchParams.get('status');
        const page = Number(parsed.searchParams.get('page') || 0);
        if (status === 'READY') {
          return Promise.resolve(
            createJsonResponse({
              items: [RESERVATION_READY_ISO],
              page,
              size: 20,
              totalItems: 1,
              totalPages: 1,
            }),
          );
        }
        const pageItems =
          page === 1 ? [RESERVATION_READY_DATE] : [RESERVATION_WAITING, RESERVATION_READY_DATE];
        return Promise.resolve(
          createJsonResponse({
            items: pageItems,
            page,
            size: 20,
            totalItems: 25,
            totalPages: 2,
          }),
        );
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });
    globalThis.fetch = fetchMock;

    renderLoansRoute(['LOAN_CREATE']);

    await waitFor(() => {
      expect(screen.getByText('Không có phiếu mượn nào')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: 'Đặt trước' }));

    const panel = screen.getByRole('tabpanel', { name: 'Đặt trước' });
    await waitFor(() => {
      expect(within(panel).getByText('Giải thuật')).toBeInTheDocument();
    });

    expect(within(panel).getByRole('columnheader', { name: 'Sách' })).toBeInTheDocument();
    expect(within(panel).getByRole('columnheader', { name: 'Độc giả' })).toBeInTheDocument();
    expect(
      within(panel).getByRole('columnheader', { name: 'Vị trí hàng đợi' }),
    ).toBeInTheDocument();
    expect(within(panel).getByRole('columnheader', { name: 'Trạng thái' })).toBeInTheDocument();
    expect(within(panel).getByRole('columnheader', { name: 'Ngày đặt' })).toBeInTheDocument();

    const waitingRow = within(panel).getByText('Giải thuật').closest('tr');
    expect(within(waitingRow).getByText('Nguyễn An')).toBeInTheDocument();
    expect(within(waitingRow).getByText('DG000001')).toBeInTheDocument();
    expect(within(waitingRow).getByText('2')).toBeInTheDocument();
    expect(within(waitingRow).getByText('Đang chờ')).toBeInTheDocument();
    expect(within(waitingRow).getByText('15/01/2027 09:30:00')).toBeInTheDocument();
    expect(within(waitingRow).queryByRole('button')).not.toBeInTheDocument();

    const readyRow = within(panel).getByText('Hệ điều hành').closest('tr');
    expect(within(readyRow).getByText('—')).toBeInTheDocument();
    expect(within(readyRow).getByText('Sẵn sàng')).toBeInTheDocument();
    expect(within(readyRow).getByText('Giữ đến 18/01/2027')).toBeInTheDocument();
    expect(within(readyRow).getByText('14/01/2027 08:15:00')).toBeInTheDocument();
    expect(within(readyRow).queryByRole('button')).not.toBeInTheDocument();

    expect(within(panel).queryByRole('button', { name: /Xuất Excel/i })).not.toBeInTheDocument();

    await user.click(within(panel).getByTitle('2'));
    await waitFor(() => {
      const reservationCalls = fetchMock.mock.calls.filter(([url]) =>
        url.startsWith('/api/reservations'),
      );
      expect(reservationCalls).toHaveLength(2);
      const pageUrl = new URL(reservationCalls[1][0], 'http://localhost');
      expect(pageUrl.searchParams.get('page')).toBe('1');
    });

    await user.click(within(panel).getByRole('combobox', { name: 'Trạng thái đặt trước' }));
    await user.click(await screen.findByTitle('Sẵn sàng'));

    await waitFor(() => {
      expect(within(panel).getByText('Mạng máy tính')).toBeInTheDocument();
    });
    expect(within(panel).getByText('Giữ đến 20/01/2027 17:00:00')).toBeInTheDocument();

    const reservationCalls = fetchMock.mock.calls.filter(([url]) =>
      url.startsWith('/api/reservations'),
    );
    const filteredUrl = new URL(reservationCalls[2][0], 'http://localhost');
    expect(filteredUrl.searchParams.get('status')).toBe('READY');
    expect(filteredUrl.searchParams.get('page')).toBe('0');
  });

  // FR-27, NFR-09, SCR-12: tab Đặt trước hiển thị đúng câu lỗi kèm Thử lại và câu rỗng nguyên văn khi server trả rỗng.
  it('hiển thị đúng trạng thái lỗi kèm Thử lại và trạng thái rỗng ở tab Đặt trước', async () => {
    const user = userEvent.setup({ delay: null });
    let reservationCalls = 0;

    globalThis.fetch = vi.fn((url) => {
      if (url.startsWith('/api/loans')) {
        return Promise.resolve(createJsonResponse(SAMPLE_LOANS_PAGE));
      }
      reservationCalls += 1;
      if (reservationCalls === 1) {
        return Promise.resolve(
          createJsonResponse(
            { status: 500, code: 'INTERNAL_ERROR', message: 'Lỗi tải đặt trước' },
            500,
          ),
        );
      }
      return Promise.resolve(
        createJsonResponse({ items: [], page: 0, size: 20, totalItems: 0, totalPages: 0 }),
      );
    });

    renderLoansRoute(['LOAN_CREATE']);

    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: 'Đặt trước' }));

    const panel = screen.getByRole('tabpanel', { name: 'Đặt trước' });
    await waitFor(() => {
      expect(within(panel).getByText('Không tải được danh sách')).toBeInTheDocument();
    });

    await user.click(within(panel).getByRole('button', { name: 'Thử lại' }));

    await waitFor(() => {
      expect(within(panel).getByText('Không có lượt đặt trước nào')).toBeInTheDocument();
    });
  });

  it('CQ2-221: bảng Đặt trước tự co theo khung, tên sách dài xuống dòng và đủ cột', async () => {
    const user = userEvent.setup({ delay: null });
    const longTitle = 'Giáo trình cấu trúc dữ liệu '.repeat(4).trim();
    const reservation = { ...RESERVATION_WAITING, book: { id: 20, title: longTitle } };
    globalThis.fetch = vi.fn((url) =>
      Promise.resolve(
        createJsonResponse(
          url.startsWith('/api/loans')
            ? SAMPLE_LOANS_PAGE
            : { items: [reservation], page: 0, size: 20, totalItems: 1, totalPages: 1 },
        ),
      ),
    );
    renderLoansRoute(['LOAN_CREATE']);

    await user.click(screen.getByRole('tab', { name: 'Đặt trước' }));
    const panel = screen.getByRole('tabpanel', { name: 'Đặt trước' });
    const title = await within(panel).findByText(longTitle);

    // 'max-content' ép bảng rộng hơn khung và đẩy ba cột cuối ra ngoài.
    const table = within(panel).getByRole('table');
    expect(table.style.width).toBe('auto');
    expect(table.style.minWidth).toBe('100%');
    expect(title).toHaveClass('table-wrap-text');
    expect(within(panel).getByRole('columnheader', { name: 'Ngày đặt' })).toBeInTheDocument();
  });

  // FR-39, FR-05, SCR-12: nút Xuất Excel phiếu mượn chỉ hiện khi có quyền LOAN_CREATE; thiếu LOAN_CREATE không có nút.
  it('ẩn nút Xuất Excel khi thiếu quyền LOAN_CREATE và hiện khi có LOAN_CREATE (FR-39)', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(createJsonResponse(SAMPLE_LOANS_PAGE));

    const { unmount } = renderLoansRoute(['BOOK_VIEW'], { protect: false });
    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /Xuất Excel/i })).not.toBeInTheDocument();
    unmount();

    renderLoansRoute(['LOAN_CREATE']);
    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Xuất Excel/i })).toBeEnabled();
  });

  // FR-39, SCR-12: Xuất Excel phiếu mượn gửi bộ lọc đang áp dụng (readerQuery, status, overdue), bỏ chữ đang gõ dở và không gửi page/size/sort.
  it('Xuất Excel gửi bộ lọc đang áp dụng, bỏ chữ gõ dở và không gửi page/size/sort (FR-39)', async () => {
    const user = userEvent.setup({ delay: null });
    URL.createObjectURL = vi.fn().mockReturnValue('blob:loans-export');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const exportedUrls = [];
    const fetchMock = vi.fn((url) => {
      if (url.startsWith('/api/loans/export')) {
        exportedUrls.push(url);
        return Promise.resolve({
          ok: true,
          status: 200,
          headers: new Headers({ 'content-disposition': 'attachment; filename="loans.xlsx"' }),
          blob: async () => new Blob(['xlsx']),
          text: async () => '',
        });
      }
      const parsed = new URL(url, 'http://localhost');
      const page = Number(parsed.searchParams.get('page') || 0);
      return Promise.resolve(
        createJsonResponse({
          items: [page === 1 ? LOAN_RETURNED : LOAN_OVERDUE],
          page,
          size: 20,
          totalItems: 25,
          totalPages: 2,
        }),
      );
    });
    globalThis.fetch = fetchMock;

    renderLoansRoute(['LOAN_CREATE']);

    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });

    const readerInput = screen.getByLabelText('Tìm độc giả');
    await user.type(readerInput, 'DG000001');
    await user.click(screen.getByRole('button', { name: /Tìm/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    await user.click(screen.getByRole('combobox', { name: 'Trạng thái phiếu mượn' }));
    await user.click(await screen.findByTitle('Đang mượn'));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    const overdueCheckbox = screen.getByRole('checkbox', { name: 'Chỉ phiếu quá hạn' });
    await user.click(overdueCheckbox);
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(4);
    });

    await user.click(screen.getByTitle('2'));
    await waitFor(() => {
      expect(screen.getByText('Trần Bình')).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(5);

    // Gõ từ khóa mới nhưng chưa bấm Tìm: Xuất Excel vẫn phải dùng bộ lọc đang áp dụng.
    await user.clear(readerInput);
    await user.type(readerInput, 'gõ dở chưa tìm');
    expect(fetchMock).toHaveBeenCalledTimes(5);

    await user.click(screen.getByRole('button', { name: /Xuất Excel/i }));

    await waitFor(() => {
      expect(exportedUrls).toHaveLength(1);
      expect(screen.getByRole('button', { name: /Xuất Excel/i })).toBeEnabled();
    });

    const firstExport = new URL(exportedUrls[0], 'http://localhost');
    expect(firstExport.pathname).toBe('/api/loans/export');
    expect(Array.from(firstExport.searchParams.keys())).toEqual([
      'readerQuery',
      'status',
      'overdue',
    ]);
    expect(firstExport.searchParams.get('readerQuery')).toBe('DG000001');
    expect(firstExport.searchParams.get('status')).toBe('OPEN');
    expect(firstExport.searchParams.get('overdue')).toBe('true');
    expect(firstExport.searchParams.has('page')).toBe(false);
    expect(firstExport.searchParams.has('size')).toBe(false);
    expect(firstExport.searchParams.has('sort')).toBe(false);

    // Tắt Chỉ phiếu quá hạn: Xuất Excel không gửi overdue và vẫn bỏ chữ đang gõ dở.
    await user.click(overdueCheckbox);
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(7);
    });

    await user.click(screen.getByRole('button', { name: /Xuất Excel/i }));

    await waitFor(() => {
      expect(exportedUrls).toHaveLength(2);
      expect(screen.getByRole('button', { name: /Xuất Excel/i })).toBeEnabled();
    });

    const secondExport = new URL(exportedUrls[1], 'http://localhost');
    expect(secondExport.pathname).toBe('/api/loans/export');
    expect(Array.from(secondExport.searchParams.keys())).toEqual(['readerQuery', 'status']);
    expect(secondExport.searchParams.get('readerQuery')).toBe('DG000001');
    expect(secondExport.searchParams.get('status')).toBe('OPEN');
    expect(secondExport.searchParams.has('overdue')).toBe(false);
    expect(secondExport.searchParams.has('page')).toBe(false);
    expect(secondExport.searchParams.has('size')).toBe(false);
    expect(secondExport.searchParams.has('sort')).toBe(false);
  });

  // FR-31, SCR-12: hàng đợi đặt trước có đủ 5 trạng thái; vị trí hàng đợi chỉ có ý nghĩa khi WAITING, hạn giữ chỉ có ý nghĩa khi READY, và không cho thủ thư thao tác tay trên hàng đợi.
  it('hiển thị đủ 5 trạng thái đặt trước, chỉ hiện vị trí hàng đợi khi WAITING và hạn giữ khi READY', async () => {
    const user = userEvent.setup({ delay: null });
    const fetchMock = vi.fn((url) => {
      const parsed = new URL(url, 'http://localhost');
      if (parsed.pathname === '/api/loans') {
        return Promise.resolve(
          createJsonResponse({ items: [], page: 0, size: 20, totalItems: 0, totalPages: 0 }),
        );
      }
      if (parsed.pathname === '/api/reservations') {
        const status = parsed.searchParams.get('status');
        const filteredItems = status
          ? RESERVATIONS_ALL_STATUSES.filter((item) => item.status === status)
          : RESERVATIONS_ALL_STATUSES;
        return Promise.resolve(
          createJsonResponse({
            items: filteredItems,
            page: 0,
            size: 20,
            totalItems: filteredItems.length,
            totalPages: filteredItems.length > 0 ? 1 : 0,
          }),
        );
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });
    globalThis.fetch = fetchMock;

    renderLoansRoute(['LOAN_CREATE']);

    await screen.findByText('Không có phiếu mượn nào');

    await user.click(screen.getByRole('tab', { name: 'Đặt trước' }));

    const panel = screen.getByRole('tabpanel', { name: 'Đặt trước' });
    await within(panel).findByText('Cấu trúc dữ liệu');

    expect(
      within(panel).queryByRole('columnheader', { name: /Thao tác/i }),
    ).not.toBeInTheDocument();

    const waitingRow = within(panel).getByText('Cấu trúc dữ liệu').closest('tr');
    expect(within(waitingRow).getAllByRole('cell')[2]).toHaveTextContent('1');
    expect(within(waitingRow).getByText('Đang chờ')).toBeInTheDocument();
    expect(within(waitingRow).queryByText(/Giữ đến/i)).not.toBeInTheDocument();
    expect(within(waitingRow).queryByRole('button')).not.toBeInTheDocument();

    const readyRow = within(panel).getByText('Hệ quản trị CSDL').closest('tr');
    expect(within(readyRow).getAllByRole('cell')[2]).toHaveTextContent('—');
    expect(within(readyRow).getByText('Sẵn sàng')).toBeInTheDocument();
    expect(within(readyRow).getByText('Giữ đến 02/02/2027')).toBeInTheDocument();
    expect(within(readyRow).queryByRole('button')).not.toBeInTheDocument();

    const fulfilledRow = within(panel).getByText('Trí tuệ nhân tạo').closest('tr');
    expect(within(fulfilledRow).getAllByRole('cell')[2]).toHaveTextContent('—');
    expect(within(fulfilledRow).getByText('Đã nhận')).toBeInTheDocument();
    expect(within(fulfilledRow).queryByText(/Giữ đến/i)).not.toBeInTheDocument();
    expect(within(fulfilledRow).queryByRole('button')).not.toBeInTheDocument();

    const cancelledRow = within(panel).getByText('An toàn thông tin').closest('tr');
    expect(within(cancelledRow).getAllByRole('cell')[2]).toHaveTextContent('—');
    expect(within(cancelledRow).getByText('Đã hủy')).toBeInTheDocument();
    expect(within(cancelledRow).queryByText(/Giữ đến/i)).not.toBeInTheDocument();
    expect(within(cancelledRow).queryByRole('button')).not.toBeInTheDocument();

    const expiredRow = within(panel).getByText('Kỹ thuật phần mềm').closest('tr');
    expect(within(expiredRow).getAllByRole('cell')[2]).toHaveTextContent('—');
    expect(within(expiredRow).getByText('Hết hạn')).toBeInTheDocument();
    expect(within(expiredRow).queryByText(/Giữ đến/i)).not.toBeInTheDocument();
    expect(within(expiredRow).queryByRole('button')).not.toBeInTheDocument();

    await user.click(within(panel).getByRole('combobox', { name: 'Trạng thái đặt trước' }));
    expect(await screen.findByTitle('Đang chờ')).toBeInTheDocument();
    expect(screen.getByTitle('Sẵn sàng')).toBeInTheDocument();
    expect(screen.getByTitle('Đã nhận')).toBeInTheDocument();
    expect(screen.getByTitle('Đã hủy')).toBeInTheDocument();
    const expiredOption = screen.getByTitle('Hết hạn');
    expect(expiredOption).toBeInTheDocument();

    await user.click(expiredOption);
    await waitFor(() => {
      const reservationCalls = fetchMock.mock.calls.filter(([url]) =>
        url.startsWith('/api/reservations'),
      );
      expect(reservationCalls).toHaveLength(2);
      const filteredUrl = new URL(reservationCalls[1][0], 'http://localhost');
      expect(filteredUrl.searchParams.get('status')).toBe('EXPIRED');
      expect(filteredUrl.searchParams.get('page')).toBe('0');
    });

    await waitFor(() => {
      expect(within(panel).queryByText('Cấu trúc dữ liệu')).not.toBeInTheDocument();
    });
    expect(within(panel).getByText('Kỹ thuật phần mềm')).toBeInTheDocument();
  });
});
