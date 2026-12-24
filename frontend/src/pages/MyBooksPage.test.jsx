import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { App as AntdApp, ConfigProvider, Grid } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { ApiError } from '../api/apiClient';
import { fetchMyFines, fetchMyLoanItems } from '../api/myLoansApi';
import { GUEST_AUTH_STATE } from '../auth/authContext';
import { AuthProvider } from '../auth/AuthProvider';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { useMyLoanItems } from '../hooks/useMyLoanItems';
import { appTheme } from '../theme/themeConfig';
import { MyBooksPage } from './MyBooksPage';

vi.mock('../api/myLoansApi', () => ({
  fetchMyLoanItems: vi.fn(),
  fetchMyFines: vi.fn(),
}));

function renderMyBooksRoute(permissions = ['LOAN_VIEW_OWN']) {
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
              id: 'u-reader',
              username: 'docgia01',
              email: 'docgia01@example.com',
              fullName: 'Nguyễn An',
              roles: ['READER'],
              permissions,
              reader: null,
            },
            user: {
              id: 'u-reader',
              username: 'docgia01',
              email: 'docgia01@example.com',
              fullName: 'Nguyễn An',
              roles: ['READER'],
            },
          }}
        >
          <MemoryRouter initialEntries={['/sach-cua-toi']}>
            <Routes>
              <Route
                path="/sach-cua-toi"
                element={
                  <ProtectedRoute permission="LOAN_VIEW_OWN">
                    <MyBooksPage />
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

const OPEN_ITEM_OVERDUE = {
  id: 1,
  book: { id: 10, title: 'Cấu trúc dữ liệu và giải thuật', coverUrl: null },
  barcode: 'BC0001',
  borrowedDate: '2026-12-01',
  dueDate: '2099-12-31',
  renewalCount: 1,
  returnedAt: null,
  returnCondition: null,
  overdueDays: 3,
  daysRemaining: -3,
  renewable: false,
  renewBlockReasons: [{ code: 'ITEM_OVERDUE', message: 'Sách đã quá hạn' }],
};

const OPEN_ITEM_DUE_SOON = {
  id: 2,
  book: { id: 11, title: 'Lập trình hướng đối tượng', coverUrl: '/api/books/11/cover' },
  barcode: 'BC0002',
  borrowedDate: '2026-12-10',
  dueDate: '2020-01-01',
  renewalCount: 0,
  returnedAt: null,
  returnCondition: null,
  overdueDays: 0,
  daysRemaining: 1,
  renewable: true,
  renewBlockReasons: [],
};

const OPEN_ITEM_NORMAL = {
  id: 3,
  book: { id: 12, title: 'Mạng máy tính', coverUrl: null },
  barcode: 'BC0003',
  borrowedDate: '2026-12-15',
  dueDate: '2026-12-29',
  renewalCount: 0,
  returnedAt: null,
  returnCondition: null,
  overdueDays: 0,
  daysRemaining: 5,
  renewable: true,
  renewBlockReasons: [],
};

const RETURNED_ITEM = {
  id: 101,
  book: { id: 20, title: 'Cơ sở dữ liệu', coverUrl: null },
  barcode: 'BC0101',
  borrowedDate: '2027-01-01',
  dueDate: '2027-01-20',
  renewalCount: 0,
  returnedAt: '2027-01-14T18:30:05Z',
  returnCondition: 'GOOD',
  overdueDays: 0,
};

const FINE_UNPAID = {
  id: 201,
  book: { id: 30, title: 'Giải tích 1' },
  barcode: 'BC0201',
  type: 'LATE',
  amount: 15000,
  status: 'UNPAID',
  createdAt: '2027-01-14T18:30:05Z',
  paidAt: null,
  paidBy: null,
};

const FINE_PAID = {
  id: 202,
  book: { id: 31, title: 'Vật lý đại cương' },
  barcode: 'BC0202',
  type: 'DAMAGED',
  amount: 30000,
  status: 'PAID',
  createdAt: '2027-01-10T09:00:00+07:00',
  paidAt: '2027-01-11T10:00:00+07:00',
  paidBy: 'thuthu01',
};

describe('MyBooksPage (FR-32, SCR-06)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // FR-05, FR-32, SCR-06: thiếu quyền LOAN_VIEW_OWN phải bị chặn 403 không gọi API; có quyền thấy đúng 3 tab theo thứ tự, không có Đặt trước và chưa có nút Gia hạn.
  it('FR-32: chặn thiếu quyền 403 và hiện đúng 3 tab, không có Đặt trước', async () => {
    fetchMyLoanItems.mockResolvedValue({
      items: [OPEN_ITEM_NORMAL],
      page: 0,
      size: 20,
      totalItems: 1,
      totalPages: 1,
    });

    const { unmount } = renderMyBooksRoute(['BOOK_VIEW']);
    expect(screen.getByText('403')).toBeInTheDocument();
    expect(fetchMyLoanItems).not.toHaveBeenCalled();
    expect(fetchMyFines).not.toHaveBeenCalled();
    unmount();

    renderMyBooksRoute(['LOAN_VIEW_OWN']);

    expect(screen.getByRole('heading', { name: 'Sách của tôi' })).toBeInTheDocument();
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Đang mượn',
      'Lịch sử',
      'Phạt',
    ]);
    expect(screen.queryByRole('tab', { name: 'Đặt trước' })).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Mạng máy tính')).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /Gia hạn/i })).not.toBeInTheDocument();
  });

  // FR-32, SCR-06: tình trạng sách đang mượn phải lấy trực tiếp từ daysRemaining của server để tránh lệch múi giờ hoặc giờ máy khách.
  it('FR-32: hiển thị quá hạn và còn n ngày theo daysRemaining của server', async () => {
    fetchMyLoanItems.mockResolvedValue({
      items: [OPEN_ITEM_OVERDUE, OPEN_ITEM_DUE_SOON, OPEN_ITEM_NORMAL],
      page: 0,
      size: 20,
      totalItems: 3,
      totalPages: 1,
    });

    renderMyBooksRoute(['LOAN_VIEW_OWN']);

    await waitFor(() => {
      expect(screen.getByText('Cấu trúc dữ liệu và giải thuật')).toBeInTheDocument();
    });

    expect(screen.getByText('BC0001')).toBeInTheDocument();
    expect(screen.getByText('01/12/2026')).toBeInTheDocument();
    expect(screen.getByText('31/12/2099')).toBeInTheDocument();
    expect(screen.getByText('Quá hạn 3 ngày')).toBeInTheDocument();

    expect(screen.getByText('Lập trình hướng đối tượng')).toBeInTheDocument();
    expect(screen.getByText('BC0002')).toBeInTheDocument();
    expect(screen.getByText('01/01/2020')).toBeInTheDocument();
    expect(screen.getByText('Còn 1 ngày')).toBeInTheDocument();

    expect(screen.getByText('Mạng máy tính')).toBeInTheDocument();
    expect(screen.getByText('Còn 5 ngày')).toBeInTheDocument();
  });

  // FR-32, FSD mục 2, SCR-06: tab Lịch sử hiển thị ngày trả từ returnedAt (ISO 8601) sang dd/MM/yyyy theo múi giờ Việt Nam.
  it('FR-32: tab Lịch sử hiển thị ngày trả theo giờ Việt Nam và đủ cột', async () => {
    const user = userEvent.setup({ delay: null });
    fetchMyLoanItems
      .mockResolvedValueOnce({
        items: [],
        page: 0,
        size: 20,
        totalItems: 0,
        totalPages: 0,
      })
      .mockResolvedValueOnce({
        items: [RETURNED_ITEM],
        page: 0,
        size: 20,
        totalItems: 1,
        totalPages: 1,
      });

    renderMyBooksRoute(['LOAN_VIEW_OWN']);

    await waitFor(() => {
      expect(screen.getByText('Bạn chưa mượn cuốn sách nào')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: 'Lịch sử' }));

    const historyPanel = screen.getByRole('tabpanel', { name: 'Lịch sử' });
    await waitFor(() => {
      expect(within(historyPanel).getByText('Cơ sở dữ liệu')).toBeInTheDocument();
    });

    expect(within(historyPanel).getByText('BC0101')).toBeInTheDocument();
    expect(within(historyPanel).getByText('01/01/2027')).toBeInTheDocument();
    expect(within(historyPanel).getByText('15/01/2027')).toBeInTheDocument();
    expect(within(historyPanel).getByText('20/01/2027')).toBeInTheDocument();
  });

  // FR-32, SCR-06: tổng tiền phạt chưa đóng phải lấy từ totalUnpaid của server (vì có thể có thêm khoản phạt ở trang khác), không cộng từ các dòng đang hiển thị.
  it('FR-32: tab Phạt lấy tổng phạt chưa đóng từ totalUnpaid khác tổng các dòng', async () => {
    const user = userEvent.setup({ delay: null });
    fetchMyLoanItems.mockResolvedValue({
      items: [],
      page: 0,
      size: 20,
      totalItems: 0,
      totalPages: 0,
    });
    fetchMyFines.mockResolvedValue({
      items: [FINE_UNPAID, FINE_PAID],
      page: 0,
      size: 20,
      totalItems: 2,
      totalPages: 1,
      totalUnpaid: 45000,
    });

    renderMyBooksRoute(['LOAN_VIEW_OWN']);

    await waitFor(() => {
      expect(screen.getByText('Bạn chưa mượn cuốn sách nào')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: 'Phạt' }));

    const finesPanel = screen.getByRole('tabpanel', { name: 'Phạt' });
    await waitFor(() => {
      expect(within(finesPanel).getByText('Giải tích 1')).toBeInTheDocument();
    });

    expect(within(finesPanel).getByText('Tổng tiền phạt chưa đóng')).toBeInTheDocument();
    expect(within(finesPanel).getByText('45.000 đ')).toBeInTheDocument();

    expect(within(finesPanel).getByText('Trả trễ')).toBeInTheDocument();
    expect(within(finesPanel).getByText('15.000 đ')).toBeInTheDocument();
    expect(within(finesPanel).getByText('Chưa đóng')).toBeInTheDocument();
    expect(within(finesPanel).getByText('15/01/2027')).toBeInTheDocument();

    expect(within(finesPanel).getByText('Hư hỏng')).toBeInTheDocument();
    expect(within(finesPanel).getByText('Vật lý đại cương')).toBeInTheDocument();
    expect(within(finesPanel).getByText('30.000 đ')).toBeInTheDocument();
    expect(within(finesPanel).getByText('Đã đóng')).toBeInTheDocument();
    expect(within(finesPanel).getByText('10/01/2027')).toBeInTheDocument();
  });

  // FR-32, SCR-06: mỗi tab chỉ tải API khi được mở và giữ trạng thái phân trang server độc lập với các tab khác.
  it('FR-32: mỗi tab chỉ gọi API khi được mở và phân trang server riêng từng tab', async () => {
    const user = userEvent.setup({ delay: null });

    fetchMyLoanItems.mockImplementation(({ status, page }) => {
      if (status === 'OPEN' && page === 0) {
        return Promise.resolve({
          items: [OPEN_ITEM_OVERDUE],
          page: 0,
          size: 20,
          totalItems: 25,
          totalPages: 2,
        });
      }
      if (status === 'OPEN' && page === 1) {
        return Promise.resolve({
          items: [OPEN_ITEM_NORMAL],
          page: 1,
          size: 20,
          totalItems: 25,
          totalPages: 2,
        });
      }
      if (status === 'RETURNED' && page === 0) {
        return Promise.resolve({
          items: [RETURNED_ITEM],
          page: 0,
          size: 20,
          totalItems: 22,
          totalPages: 2,
        });
      }
      return Promise.resolve({
        items: [{ ...RETURNED_ITEM, id: 102, book: { id: 21, title: 'Hệ điều hành' } }],
        page: 1,
        size: 20,
        totalItems: 22,
        totalPages: 2,
      });
    });

    fetchMyFines.mockImplementation(({ page }) => {
      if (page === 0) {
        return Promise.resolve({
          items: [FINE_UNPAID],
          page: 0,
          size: 20,
          totalItems: 21,
          totalPages: 2,
          totalUnpaid: 15000,
        });
      }
      return Promise.resolve({
        items: [FINE_PAID],
        page: 1,
        size: 20,
        totalItems: 21,
        totalPages: 2,
        totalUnpaid: 15000,
      });
    });

    renderMyBooksRoute(['LOAN_VIEW_OWN']);

    await waitFor(() => {
      expect(screen.getByText('Cấu trúc dữ liệu và giải thuật')).toBeInTheDocument();
    });
    expect(fetchMyLoanItems).toHaveBeenCalledTimes(1);
    expect(fetchMyLoanItems).toHaveBeenLastCalledWith(
      { status: 'OPEN', page: 0, size: 20 },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(fetchMyFines).not.toHaveBeenCalled();

    const openPanel = screen.getByRole('tabpanel', { name: 'Đang mượn' });
    await user.click(within(openPanel).getByTitle('2'));
    await waitFor(() => {
      expect(within(openPanel).getByText('Mạng máy tính')).toBeInTheDocument();
    });
    expect(fetchMyLoanItems).toHaveBeenLastCalledWith(
      { status: 'OPEN', page: 1, size: 20 },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(fetchMyFines).not.toHaveBeenCalled();

    await user.click(screen.getByRole('tab', { name: 'Lịch sử' }));
    const historyPanel = screen.getByRole('tabpanel', { name: 'Lịch sử' });
    await waitFor(() => {
      expect(within(historyPanel).getByText('Cơ sở dữ liệu')).toBeInTheDocument();
    });
    expect(fetchMyLoanItems).toHaveBeenLastCalledWith(
      { status: 'RETURNED', page: 0, size: 20 },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(fetchMyFines).not.toHaveBeenCalled();

    await user.click(within(historyPanel).getByTitle('2'));
    await waitFor(() => {
      expect(within(historyPanel).getByText('Hệ điều hành')).toBeInTheDocument();
    });
    expect(fetchMyLoanItems).toHaveBeenLastCalledWith(
      { status: 'RETURNED', page: 1, size: 20 },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );

    await user.click(screen.getByRole('tab', { name: 'Phạt' }));
    const finesPanel = screen.getByRole('tabpanel', { name: 'Phạt' });
    await waitFor(() => {
      expect(within(finesPanel).getByText('Giải tích 1')).toBeInTheDocument();
    });
    expect(fetchMyFines).toHaveBeenCalledTimes(1);
    expect(fetchMyFines).toHaveBeenLastCalledWith(
      { page: 0, size: 20 },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );

    await user.click(within(finesPanel).getByTitle('2'));
    await waitFor(() => {
      expect(within(finesPanel).getByText('Vật lý đại cương')).toBeInTheDocument();
    });
    expect(fetchMyFines).toHaveBeenLastCalledWith(
      { page: 1, size: 20 },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );

    await user.click(screen.getByRole('tab', { name: 'Đang mượn' }));
    const reopenedPanel = screen.getByRole('tabpanel', { name: 'Đang mượn' });
    expect(within(reopenedPanel).getByText('Mạng máy tính')).toBeInTheDocument();
  });

  // FR-32: phản hồi cũ về muộn khi chuyển trang không được ghi đè phản hồi của trang mới hơn.
  it('FR-32: không để phản hồi cũ về muộn ghi đè dữ liệu trang mới hơn', async () => {
    let resolvePageOne;
    let resolvePageTwo;

    fetchMyLoanItems.mockImplementation(({ page }) => {
      if (page === 0) {
        return Promise.resolve({
          items: [OPEN_ITEM_OVERDUE],
          page: 0,
          size: 20,
          totalItems: 45,
          totalPages: 3,
        });
      }
      if (page === 1) {
        return new Promise((resolve) => {
          resolvePageOne = resolve;
        });
      }
      return new Promise((resolve) => {
        resolvePageTwo = resolve;
      });
    });

    const { result, rerender } = renderHook(
      ({ page }) => useMyLoanItems({ status: 'OPEN', page, size: 20 }),
      { initialProps: { page: 0 } },
    );

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.items[0].id).toBe(OPEN_ITEM_OVERDUE.id);

    rerender({ page: 1 });
    await waitFor(() => {
      expect(resolvePageOne).toBeTypeOf('function');
    });

    const pageOneSignal = fetchMyLoanItems.mock.calls[1][1].signal;
    rerender({ page: 2 });
    await waitFor(() => {
      expect(resolvePageTwo).toBeTypeOf('function');
    });
    expect(pageOneSignal.aborted).toBe(true);

    await act(async () => {
      resolvePageTwo({
        items: [OPEN_ITEM_NORMAL],
        page: 2,
        size: 20,
        totalItems: 45,
        totalPages: 3,
      });
    });

    await waitFor(() => {
      expect(result.current.items[0].id).toBe(OPEN_ITEM_NORMAL.id);
    });

    await act(async () => {
      resolvePageOne({
        items: [OPEN_ITEM_DUE_SOON],
        page: 1,
        size: 20,
        totalItems: 45,
        totalPages: 3,
      });
    });

    expect(result.current.items[0].id).toBe(OPEN_ITEM_NORMAL.id);
    expect(result.current.page).toBe(2);
  });

  // FR-32, NFR-09, SCR-06: hiển thị đúng câu trạng thái rỗng theo đặc tả cho cả 3 tab.
  it('FR-32: hiển thị đúng câu trạng thái rỗng cho cả 3 tab', async () => {
    const user = userEvent.setup({ delay: null });
    fetchMyLoanItems.mockResolvedValue({
      items: [],
      page: 0,
      size: 20,
      totalItems: 0,
      totalPages: 0,
    });
    fetchMyFines.mockResolvedValue({
      items: [],
      page: 0,
      size: 20,
      totalItems: 0,
      totalPages: 0,
      totalUnpaid: 0,
    });

    renderMyBooksRoute(['LOAN_VIEW_OWN']);

    await waitFor(() => {
      expect(screen.getByText('Bạn chưa mượn cuốn sách nào')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: 'Lịch sử' }));
    await waitFor(() => {
      expect(screen.getByText('Chưa có lịch sử mượn')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: 'Phạt' }));
    await waitFor(() => {
      expect(screen.getByText('Bạn không có khoản phạt nào')).toBeInTheDocument();
    });
  });

  // FR-32, FR-04, NFR-09, SCR-06: hiển thị lỗi kèm nút Thử lại khi tải thất bại và hiện trang 403 khi API trả 403.
  it('FR-32: hiển thị lỗi kèm Thử lại để tải lại và hiện 403 khi API trả 403', async () => {
    const user = userEvent.setup({ delay: null });
    fetchMyLoanItems
      .mockRejectedValueOnce(
        new ApiError({ status: 500, code: 'INTERNAL_ERROR', message: 'Lỗi máy chủ' }),
      )
      .mockResolvedValueOnce({
        items: [OPEN_ITEM_NORMAL],
        page: 0,
        size: 20,
        totalItems: 1,
        totalPages: 1,
      })
      .mockRejectedValueOnce(
        new ApiError({ status: 403, code: 'FORBIDDEN', message: 'Thiếu quyền' }),
      );

    const { unmount } = renderMyBooksRoute(['LOAN_VIEW_OWN']);

    await waitFor(() => {
      expect(screen.getByText('Không tải được danh sách sách đang mượn')).toBeInTheDocument();
    });
    expect(screen.getByText('Lỗi máy chủ')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Thử lại' }));

    await waitFor(() => {
      expect(screen.getByText('Mạng máy tính')).toBeInTheDocument();
    });
    unmount();

    renderMyBooksRoute(['LOAN_VIEW_OWN']);
    await waitFor(() => {
      expect(screen.getByText('403')).toBeInTheDocument();
    });
  });

  // FR-32, NFR-08, SCR-06: ở màn hình hẹp 375 px mỗi dòng hiển thị thành một thẻ thay vì bảng để không cuộn ngang trang.
  it('FR-32: hiển thị dạng thẻ thay vì bảng ở màn hình di động 375 px', async () => {
    vi.spyOn(Grid, 'useBreakpoint').mockReturnValue({
      xs: true,
      sm: false,
      md: false,
      lg: false,
      xl: false,
      xxl: false,
    });
    fetchMyLoanItems.mockResolvedValue({
      items: [OPEN_ITEM_OVERDUE],
      page: 0,
      size: 20,
      totalItems: 1,
      totalPages: 1,
    });

    renderMyBooksRoute(['LOAN_VIEW_OWN']);

    await waitFor(() => {
      expect(screen.getByText('Cấu trúc dữ liệu và giải thuật')).toBeInTheDocument();
    });

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByText('Mã bản sao: BC0001')).toBeInTheDocument();
    expect(screen.getByText('Quá hạn 3 ngày')).toBeInTheDocument();
    expect(screen.getByText('01/12/2026')).toBeInTheDocument();
    expect(screen.getByText('31/12/2099')).toBeInTheDocument();
  });
});
