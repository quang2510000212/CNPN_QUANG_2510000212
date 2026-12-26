import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { ApiError } from '../api/apiClient';
import {
  fetchCategoryShare,
  fetchDashboardSummary,
  fetchLoansByMonth,
  fetchTopBooks,
} from '../api/reportsApi';
import { GUEST_AUTH_STATE } from '../auth/authContext';
import { AuthProvider } from '../auth/AuthProvider';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { useTopBooks } from '../hooks/useDashboardData';
import { appTheme } from '../theme/themeConfig';
import { ReportsPage } from './ReportsPage';

vi.mock('../api/reportsApi', () => ({
  fetchDashboardSummary: vi.fn(),
  fetchLoansByMonth: vi.fn(),
  fetchCategoryShare: vi.fn(),
  fetchTopBooks: vi.fn(),
  downloadReport: vi.fn(),
}));

function renderReportsRoute(permissions = ['REPORT_VIEW']) {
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
              id: 'u-librarian',
              username: 'thuthu01',
              email: 'thuthu01@example.com',
              fullName: 'Thủ thư',
              roles: ['LIBRARIAN'],
              permissions,
              reader: null,
            },
            user: {
              id: 'u-librarian',
              username: 'thuthu01',
              email: 'thuthu01@example.com',
              fullName: 'Thủ thư',
              roles: ['LIBRARIAN'],
            },
          }}
        >
          <MemoryRouter initialEntries={['/bao-cao']}>
            <Routes>
              <Route
                path="/bao-cao"
                element={
                  <ProtectedRoute permission="REPORT_VIEW">
                    <ReportsPage />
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

const SAMPLE_SUMMARY = {
  totalBooks: 1200,
  totalCopies: 3500,
  borrowedCopies: 145,
  overdueItems: 12,
  activeReaders: 420,
  unpaidFineAmount: 30000,
};

const SAMPLE_LOANS_BY_MONTH = [
  { month: '2026-02', count: 10 },
  { month: '2026-03', count: 0 },
  { month: '2026-04', count: 14 },
  { month: '2026-05', count: 18 },
  { month: '2026-06', count: 22 },
  { month: '2026-07', count: 19 },
  { month: '2026-08', count: 25 },
  { month: '2026-09', count: 31 },
  { month: '2026-10', count: 28 },
  { month: '2026-11', count: 35 },
  { month: '2026-12', count: 40 },
  { month: '2027-01', count: 42 },
];

const LONG_CATEGORY_NAME = 'Công nghệ thông tin và Kỹ thuật phần mềm hiện đại';

const SAMPLE_CATEGORY_SHARE = [
  { categoryId: 1, name: LONG_CATEGORY_NAME, loanCount: 30 },
  { categoryId: 2, name: 'Văn học', loanCount: 20 },
  { categoryId: 3, name: 'Kinh tế', loanCount: 10 },
  { categoryId: 4, name: 'Lịch sử', loanCount: 8 },
  { categoryId: 5, name: 'Khoa học', loanCount: 6 },
  { categoryId: 6, name: 'Nghệ thuật', loanCount: 4 },
  { categoryId: 7, name: 'Triết học', loanCount: 2 },
];

const LONG_BOOK_TITLE = 'Kiến trúc hệ thống phân tán quy mô lớn và thiết kế dữ liệu bền vững';

const SAMPLE_TOP_BOOKS = [
  { bookId: 101, title: LONG_BOOK_TITLE, loanCount: 54 },
  { bookId: 102, title: 'Cấu trúc dữ liệu và giải thuật', loanCount: 41 },
];

function mockAllDashboardSuccess() {
  fetchDashboardSummary.mockResolvedValue(SAMPLE_SUMMARY);
  fetchLoansByMonth.mockResolvedValue(SAMPLE_LOANS_BY_MONTH);
  fetchCategoryShare.mockResolvedValue(SAMPLE_CATEGORY_SHARE);
  fetchTopBooks.mockResolvedValue(SAMPLE_TOP_BOOKS);
}

describe('ReportsPage (FR-37, SCR-14)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // FR-05, FR-37, FR-38, SCR-14: thiếu quyền REPORT_VIEW bị chặn 403 không gọi API dashboard; người có quyền thấy đủ hai tab Tổng quan và Xuất báo cáo, đủ 6 thẻ số và tiền phạt định dạng VND.
  it('FR-37: chặn thiếu quyền 403, hiện đủ 2 tab và 6 thẻ số với tiền phạt định dạng VND', async () => {
    mockAllDashboardSuccess();

    const { unmount } = renderReportsRoute(['BOOK_VIEW']);
    expect(screen.getByText('403')).toBeInTheDocument();
    expect(fetchDashboardSummary).not.toHaveBeenCalled();
    expect(fetchLoansByMonth).not.toHaveBeenCalled();
    expect(fetchCategoryShare).not.toHaveBeenCalled();
    expect(fetchTopBooks).not.toHaveBeenCalled();
    unmount();

    renderReportsRoute(['REPORT_VIEW']);

    expect(screen.getByRole('heading', { name: 'Dashboard và báo cáo' })).toBeInTheDocument();
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Tổng quan',
      'Xuất báo cáo',
    ]);

    const summarySection = screen.getByRole('region', { name: 'Chỉ số tổng quan' });
    await waitFor(() => {
      expect(within(summarySection).getByText('Tổng đầu sách')).toBeInTheDocument();
    });

    expect(within(summarySection).getByText('1.200')).toBeInTheDocument();
    expect(within(summarySection).getByText('Tổng bản sao')).toBeInTheDocument();
    expect(within(summarySection).getByText('3.500')).toBeInTheDocument();
    expect(within(summarySection).getByText('Đang mượn')).toBeInTheDocument();
    expect(within(summarySection).getByText('145')).toBeInTheDocument();
    expect(within(summarySection).getByText('Quá hạn')).toBeInTheDocument();
    expect(within(summarySection).getByText('12')).toBeInTheDocument();
    expect(within(summarySection).getByText('Độc giả hoạt động')).toBeInTheDocument();
    expect(within(summarySection).getByText('420')).toBeInTheDocument();
    expect(within(summarySection).getByText('Tiền phạt chưa thu')).toBeInTheDocument();
    expect(within(summarySection).getByText('30.000 đ')).toBeInTheDocument();
  });

  // FR-37, SCR-14: biểu đồ cột lượt mượn 12 tháng phải hiện đủ 12 cột cũ trước, số thành chữ, mô tả cho trình đọc màn hình và title đầy đủ khi rê chuột.
  it('FR-37: hiển thị đủ 12 cột lượt mượn theo tháng kèm số liệu, mô tả trình đọc màn hình và title', async () => {
    mockAllDashboardSuccess();

    renderReportsRoute(['REPORT_VIEW']);

    const monthlySection = screen.getByRole('region', { name: 'Lượt mượn 12 tháng' });
    const chartList = await within(monthlySection).findByRole('list', {
      name: 'Biểu đồ cột lượt mượn 12 tháng',
    });
    const columns = within(chartList).getAllByRole('listitem');
    expect(columns).toHaveLength(12);

    expect(columns[0]).toHaveAttribute('aria-label', 'Tháng 02/2026: 10 lượt mượn');
    expect(columns[1]).toHaveAttribute('aria-label', 'Tháng 03/2026: 0 lượt mượn');
    expect(columns[11]).toHaveAttribute('aria-label', 'Tháng 01/2027: 42 lượt mượn');

    expect(within(monthlySection).getByText('02/2026')).toHaveAttribute(
      'title',
      'Tháng 02/2026: 10 lượt mượn',
    );
    expect(within(monthlySection).getByText('42')).toBeInTheDocument();
    expect(
      within(monthlySection).getByText(
        'Biểu đồ cột lượt mượn 12 tháng từ 02/2026 đến 01/2027, tổng 284 lượt mượn.',
      ),
    ).toBeInTheDocument();
  });

  // FR-37, SCR-14: nhiều thể loại phải giữ các thể loại lớn nhất, gộp phần còn lại thành Khác kèm số lượt và phần trăm, nhãn dài có title; bảng top 10 đủ cột và title tên sách.
  it('FR-37: gộp các thể loại nhỏ thành Khác kèm số lượt, phần trăm và hiển thị bảng top 10 sách', async () => {
    mockAllDashboardSuccess();

    renderReportsRoute(['REPORT_VIEW']);

    const categorySection = screen.getByRole('region', { name: 'Tỷ lệ theo thể loại' });
    const categoryList = await within(categorySection).findByRole('list', {
      name: 'Tỷ lệ lượt mượn theo thể loại',
    });
    const categoryItems = within(categoryList).getAllByRole('listitem');
    expect(categoryItems).toHaveLength(6);

    const longCategoryLabel = within(categoryList).getByText(LONG_CATEGORY_NAME);
    expect(longCategoryLabel).toHaveAttribute('title', LONG_CATEGORY_NAME);
    expect(within(categoryList).getByText('30 lượt (37,5%)')).toBeInTheDocument();
    expect(within(categoryList).getByText('20 lượt (25%)')).toBeInTheDocument();
    expect(within(categoryList).getByText('10 lượt (12,5%)')).toBeInTheDocument();
    expect(within(categoryList).getByText('8 lượt (10%)')).toBeInTheDocument();

    const otherLabel = within(categoryList).getByText('Khác');
    expect(otherLabel).toHaveAttribute('title', 'Khác (2 thể loại)');
    const otherRow = otherLabel.closest('li');
    expect(within(otherRow).getByText('6 lượt (7,5%)')).toBeInTheDocument();
    expect(within(categoryList).queryByText('Nghệ thuật')).not.toBeInTheDocument();
    expect(within(categoryList).queryByText('Triết học')).not.toBeInTheDocument();

    const topBooksSection = screen.getByRole('region', { name: 'Top 10 sách mượn nhiều' });
    await waitFor(() => {
      expect(within(topBooksSection).getByText(LONG_BOOK_TITLE)).toBeInTheDocument();
    });
    expect(within(topBooksSection).getByRole('columnheader', { name: 'Hạng' })).toBeInTheDocument();
    expect(
      within(topBooksSection).getByRole('columnheader', { name: 'Tên sách' }),
    ).toBeInTheDocument();
    expect(
      within(topBooksSection).getByRole('columnheader', { name: 'Lượt mượn' }),
    ).toBeInTheDocument();
    expect(within(topBooksSection).getByText(LONG_BOOK_TITLE)).toHaveAttribute(
      'title',
      LONG_BOOK_TITLE,
    );
    expect(within(topBooksSection).getByText('54')).toBeInTheDocument();
    expect(within(topBooksSection).getByText('41')).toBeInTheDocument();
  });

  // FR-37, AC-37-3, NFR-09, SCR-14: khi mọi số đều bằng 0 và mảng dữ liệu rỗng, khối chỉ số tổng quan vẫn hiện đủ 6 thẻ giá trị 0, còn ba khối biểu đồ và bảng hiện "Chưa có dữ liệu".
  it('FR-37: hiện đủ 6 chỉ số bằng 0 ở khối tổng quan và "Chưa có dữ liệu" ở ba khối còn lại', async () => {
    fetchDashboardSummary.mockResolvedValue({
      totalBooks: 0,
      totalCopies: 0,
      borrowedCopies: 0,
      overdueItems: 0,
      activeReaders: 0,
      unpaidFineAmount: 0,
    });
    fetchLoansByMonth.mockResolvedValue(
      SAMPLE_LOANS_BY_MONTH.map((item) => ({ ...item, count: 0 })),
    );
    fetchCategoryShare.mockResolvedValue([]);
    fetchTopBooks.mockResolvedValue([]);

    renderReportsRoute(['REPORT_VIEW']);

    const summarySection = screen.getByRole('region', { name: 'Chỉ số tổng quan' });
    await waitFor(() => {
      expect(within(summarySection).getByText('Tổng đầu sách')).toBeInTheDocument();
      expect(screen.getAllByText('Chưa có dữ liệu')).toHaveLength(3);
    });

    expect(within(summarySection).queryByText('Chưa có dữ liệu')).not.toBeInTheDocument();
    expect(within(summarySection).getByText('Tổng bản sao')).toBeInTheDocument();
    expect(within(summarySection).getByText('Đang mượn')).toBeInTheDocument();
    expect(within(summarySection).getByText('Quá hạn')).toBeInTheDocument();
    expect(within(summarySection).getByText('Độc giả hoạt động')).toBeInTheDocument();
    expect(within(summarySection).getByText('Tiền phạt chưa thu')).toBeInTheDocument();
    expect(within(summarySection).getAllByText('0')).toHaveLength(5);
    expect(within(summarySection).getByText('0 đ')).toBeInTheDocument();

    expect(
      within(screen.getByRole('region', { name: 'Lượt mượn 12 tháng' })).getByText(
        'Chưa có dữ liệu',
      ),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'Tỷ lệ theo thể loại' })).getByText(
        'Chưa có dữ liệu',
      ),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'Top 10 sách mượn nhiều' })).getByText(
        'Chưa có dữ liệu',
      ),
    ).toBeInTheDocument();
  });

  it('FR-37: hiển thị "Chưa có dữ liệu" ở khối tổng quan khi summary là null', async () => {
    fetchDashboardSummary.mockResolvedValue(null);
    fetchLoansByMonth.mockResolvedValue(SAMPLE_LOANS_BY_MONTH);
    fetchCategoryShare.mockResolvedValue(SAMPLE_CATEGORY_SHARE);
    fetchTopBooks.mockResolvedValue(SAMPLE_TOP_BOOKS);

    renderReportsRoute(['REPORT_VIEW']);

    const summarySection = screen.getByRole('region', { name: 'Chỉ số tổng quan' });
    await waitFor(() => {
      expect(within(summarySection).getByText('Chưa có dữ liệu')).toBeInTheDocument();
    });
    expect(within(summarySection).queryByText('Tổng đầu sách')).not.toBeInTheDocument();
  });

  // FR-37, NFR-09, SCR-14: lỗi ở một khối không được làm hỏng các khối khác và bấm Thử lại chỉ tải lại riêng khối bị lỗi.
  it('FR-37: lỗi một khối không ảnh hưởng khối khác và bấm Thử lại chỉ gọi lại API khối lỗi', async () => {
    const user = userEvent.setup({ delay: null });

    fetchDashboardSummary.mockResolvedValue(SAMPLE_SUMMARY);
    fetchLoansByMonth
      .mockRejectedValueOnce(
        new ApiError({ status: 500, code: 'INTERNAL_ERROR', message: 'Lỗi thống kê theo tháng' }),
      )
      .mockResolvedValueOnce(SAMPLE_LOANS_BY_MONTH);
    fetchCategoryShare.mockResolvedValue(SAMPLE_CATEGORY_SHARE);
    fetchTopBooks.mockResolvedValue(SAMPLE_TOP_BOOKS);

    renderReportsRoute(['REPORT_VIEW']);

    const summarySection = screen.getByRole('region', { name: 'Chỉ số tổng quan' });
    const monthlySection = screen.getByRole('region', { name: 'Lượt mượn 12 tháng' });
    const categorySection = screen.getByRole('region', { name: 'Tỷ lệ theo thể loại' });
    const topBooksSection = screen.getByRole('region', { name: 'Top 10 sách mượn nhiều' });

    await waitFor(() => {
      expect(
        within(monthlySection).getByText('Không tải được lượt mượn 12 tháng'),
      ).toBeInTheDocument();
    });
    expect(within(monthlySection).getByText('Lỗi thống kê theo tháng')).toBeInTheDocument();

    expect(within(summarySection).getByText('30.000 đ')).toBeInTheDocument();
    expect(within(categorySection).getByText('Văn học')).toBeInTheDocument();
    expect(within(topBooksSection).getByText(LONG_BOOK_TITLE)).toBeInTheDocument();

    await user.click(within(monthlySection).getByRole('button', { name: 'Thử lại' }));

    const recoveredList = await within(monthlySection).findByRole('list', {
      name: 'Biểu đồ cột lượt mượn 12 tháng',
    });
    expect(within(recoveredList).getAllByRole('listitem')).toHaveLength(12);

    expect(fetchLoansByMonth).toHaveBeenCalledTimes(2);
    expect(fetchDashboardSummary).toHaveBeenCalledTimes(1);
    expect(fetchCategoryShare).toHaveBeenCalledTimes(1);
    expect(fetchTopBooks).toHaveBeenCalledTimes(1);
  });

  // FR-37: khi rời trang phải hủy toàn bộ yêu cầu đang chờ bằng AbortController để tránh cập nhật state sau khi gỡ; phản hồi cũ về muộn không ghi đè phản hồi mới.
  it('FR-37: hủy toàn bộ yêu cầu đang chờ khi rời trang và không để phản hồi cũ ghi đè phản hồi mới', async () => {
    const capturedSignals = [];
    const pendingResolvers = [];

    function createPendingRequest() {
      return vi.fn(({ signal }) => {
        capturedSignals.push(signal);
        return new Promise((resolve) => {
          pendingResolvers.push(resolve);
        });
      });
    }

    fetchDashboardSummary.mockImplementation(createPendingRequest());
    fetchLoansByMonth.mockImplementation(createPendingRequest());
    fetchCategoryShare.mockImplementation(createPendingRequest());
    fetchTopBooks.mockImplementation(createPendingRequest());

    const { unmount } = renderReportsRoute(['REPORT_VIEW']);

    await waitFor(() => {
      expect(capturedSignals).toHaveLength(4);
    });
    expect(capturedSignals.every((signal) => signal.aborted === false)).toBe(true);

    unmount();

    expect(capturedSignals.every((signal) => signal.aborted === true)).toBe(true);

    await act(async () => {
      pendingResolvers[0](SAMPLE_SUMMARY);
      pendingResolvers[1](SAMPLE_LOANS_BY_MONTH);
      pendingResolvers[2](SAMPLE_CATEGORY_SHARE);
      pendingResolvers[3](SAMPLE_TOP_BOOKS);
    });

    vi.clearAllMocks();

    let resolveFirst;
    let resolveSecond;
    fetchTopBooks
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSecond = resolve;
          }),
      );

    const { result } = renderHook(() => useTopBooks());

    await waitFor(() => {
      expect(resolveFirst).toBeTypeOf('function');
    });
    const firstSignal = fetchTopBooks.mock.calls[0][0].signal;

    act(() => {
      result.current.reload();
    });

    await waitFor(() => {
      expect(resolveSecond).toBeTypeOf('function');
    });
    expect(firstSignal.aborted).toBe(true);

    await act(async () => {
      resolveSecond([{ bookId: 2, title: 'Sách mới hơn', loanCount: 25 }]);
    });

    await waitFor(() => {
      expect(result.current.data).toEqual([{ bookId: 2, title: 'Sách mới hơn', loanCount: 25 }]);
    });

    await act(async () => {
      resolveFirst([{ bookId: 1, title: 'Sách cũ về muộn', loanCount: 5 }]);
    });

    expect(result.current.data).toEqual([{ bookId: 2, title: 'Sách mới hơn', loanCount: 25 }]);
  });
});
