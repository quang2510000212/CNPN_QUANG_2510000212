import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { AppRoutes } from '../App';
import { ApiError } from '../api/apiClient';
import { downloadFineReceipt, fetchFines, payFine } from '../api/finesApi';
import { GUEST_AUTH_STATE } from '../auth/authContext';
import { AuthProvider } from '../auth/AuthProvider';
import { appTheme } from '../theme/themeConfig';
import { FinesPage } from './FinesPage';

vi.mock('../api/finesApi', () => ({
  fetchFines: vi.fn(),
  payFine: vi.fn(),
  downloadFineReceipt: vi.fn(),
}));

const FINE_LATE_UNPAID = {
  id: 101,
  reader: { id: 12, cardNumber: 'DG000012', fullName: 'Nguyễn An' },
  book: { id: 5, title: 'Lập trình Java' },
  barcode: 'BC-0001',
  type: 'LATE',
  amount: 15000,
  status: 'UNPAID',
  createdAt: '2027-01-15T02:30:00Z',
  paidAt: null,
  paidBy: null,
};

const FINE_DAMAGED_PAID = {
  id: 102,
  reader: { id: 13, cardNumber: 'DG000013', fullName: 'Trần Bình' },
  book: { id: 6, title: 'Cấu trúc dữ liệu' },
  barcode: 'BC-0002',
  type: 'DAMAGED',
  amount: 50000,
  status: 'PAID',
  createdAt: '2027-01-16T07:45:00+07:00',
  paidAt: '2027-01-17T08:15:30+07:00',
  paidBy: 'thuthu01',
};

const FINE_LOST_UNPAID = {
  id: 103,
  reader: { id: 14, cardNumber: 'DG000014', fullName: 'Lê Cúc' },
  book: { id: 7, title: 'Mạng máy tính' },
  barcode: 'BC-0003',
  type: 'LOST',
  amount: 120000,
  status: 'UNPAID',
  createdAt: '2027-01-18T10:00:00+07:00',
  paidAt: null,
  paidBy: null,
};

const FINE_LATE_PAID = {
  id: 104,
  reader: { id: 15, cardNumber: 'DG000015', fullName: 'Phạm Dũng' },
  book: { id: 8, title: 'Hệ điều hành' },
  barcode: 'BC-0004',
  type: 'LATE',
  amount: 20000,
  status: 'PAID',
  createdAt: '2027-01-19T09:00:00+07:00',
  paidAt: '2027-01-20T10:30:00+07:00',
  paidBy: 'thuthu01',
};

const SAMPLE_FINES_PAGE = {
  items: [FINE_LATE_UNPAID, FINE_DAMAGED_PAID, FINE_LOST_UNPAID],
  page: 0,
  size: 20,
  totalItems: 3,
  totalPages: 1,
};

function renderFinesPage() {
  return render(
    <ConfigProvider
      locale={viVN}
      theme={{ ...appTheme, token: { ...appTheme.token, motion: false } }}
    >
      <AntdApp>
        <MemoryRouter initialEntries={['/muon-tra/phat']}>
          <FinesPage />
        </MemoryRouter>
      </AntdApp>
    </ConfigProvider>,
  );
}

function renderFinesAppRoute(permissions = ['FINE_MANAGE']) {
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
          <MemoryRouter initialEntries={['/muon-tra/phat']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </AntdApp>
    </ConfigProvider>,
  );
}

describe('FinesPage (FR-34, FR-35, FR-36, SCR-13)', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  // FR-34, FR-05, SCR-13: chỉ người có quyền FINE_MANAGE mới vào được /muon-tra/phat; thiếu quyền nhận 403 và không gọi API.
  it('FR-34: chặn người thiếu quyền FINE_MANAGE ở route /muon-tra/phat bằng 403 và mở màn hình khi đủ quyền', async () => {
    fetchFines.mockResolvedValue(SAMPLE_FINES_PAGE);

    const { unmount } = renderFinesAppRoute(['LOAN_CREATE']);
    expect(screen.getByText('403')).toBeInTheDocument();
    expect(screen.getByText('Bạn không có quyền truy cập trang này.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Thu tiền phạt' })).not.toBeInTheDocument();
    expect(fetchFines).not.toHaveBeenCalled();
    unmount();

    renderFinesAppRoute(['FINE_MANAGE']);
    expect(screen.getByRole('link', { name: 'Thu tiền phạt' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Thu tiền phạt' })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('DG000012')).toBeInTheDocument();
    });
    expect(fetchFines).toHaveBeenCalledTimes(1);
    expect(fetchFines.mock.calls[0][0]).toEqual({
      status: undefined,
      readerQuery: undefined,
      page: 0,
      size: 20,
    });
  });

  // FR-34, FR-35, FR-36, SCR-13: bảng khoản phạt đúng thứ tự 9 cột, định dạng tiền và giờ Việt Nam, nút Thu tiền chỉ ở khoản chưa đóng và nút Biên nhận chỉ ở khoản đã đóng.
  it('FR-34, FR-35, FR-36: hiển thị đúng thứ tự 9 cột, định dạng tiền và giờ Việt Nam, đúng nút theo trạng thái', async () => {
    fetchFines.mockResolvedValue(SAMPLE_FINES_PAGE);

    renderFinesPage();

    await waitFor(() => {
      expect(screen.getByText('DG000012')).toBeInTheDocument();
    });

    expect(screen.getByRole('heading', { name: 'Thu tiền phạt' })).toBeInTheDocument();

    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent.trim());
    expect(headers).toEqual([
      'Mã',
      'Độc giả',
      'Sách',
      'Lý do',
      'Số tiền',
      'Trạng thái',
      'Ngày phát sinh',
      'Ngày thu',
      'Thao tác',
    ]);

    const lateRow = screen.getByText('DG000012').closest('tr');
    const lateCells = within(lateRow).getAllByRole('cell');
    expect(lateCells[0]).toHaveTextContent('101');
    expect(lateCells[1]).toHaveTextContent('Nguyễn An');
    expect(lateCells[1]).toHaveTextContent('DG000012');
    expect(lateCells[2]).toHaveTextContent('Lập trình Java');
    expect(lateCells[2]).toHaveTextContent('BC-0001');
    expect(lateCells[3]).toHaveTextContent('Trả trễ');
    expect(lateCells[4]).toHaveTextContent('15.000 đ');
    expect(lateCells[5]).toHaveTextContent('Chưa đóng');
    // 2027-01-15T02:30:00Z phải đổi sang giờ Việt Nam (+07:00) thành 15/01/2027 09:30:00.
    expect(lateCells[6]).toHaveTextContent('15/01/2027 09:30:00');
    expect(lateCells[7]).toHaveTextContent('—');
    expect(
      within(lateCells[8]).getByRole('button', { name: 'Thu tiền khoản phạt 101 của Nguyễn An' }),
    ).toBeEnabled();
    expect(within(lateCells[8]).queryByRole('button', { name: /Biên nhận/i })).toBeNull();

    const damagedRow = screen.getByText('DG000013').closest('tr');
    const damagedCells = within(damagedRow).getAllByRole('cell');
    expect(damagedCells[0]).toHaveTextContent('102');
    expect(damagedCells[3]).toHaveTextContent('Hư hỏng');
    expect(damagedCells[4]).toHaveTextContent('50.000 đ');
    expect(damagedCells[5]).toHaveTextContent('Đã đóng');
    expect(damagedCells[6]).toHaveTextContent('16/01/2027 07:45:00');
    expect(damagedCells[7]).toHaveTextContent('17/01/2027 08:15:30');
    expect(
      within(damagedCells[8]).getByRole('button', {
        name: 'Tải biên nhận khoản phạt 102 của Trần Bình',
      }),
    ).toBeEnabled();
    expect(within(damagedCells[8]).queryByRole('button', { name: /Thu tiền/i })).toBeNull();

    const lostRow = screen.getByText('DG000014').closest('tr');
    const lostCells = within(lostRow).getAllByRole('cell');
    expect(lostCells[3]).toHaveTextContent('Làm mất');
    expect(lostCells[4]).toHaveTextContent('120.000 đ');
    expect(
      within(lostCells[8]).getByRole('button', { name: 'Thu tiền khoản phạt 103 của Lê Cúc' }),
    ).toBeEnabled();
    expect(within(lostCells[8]).queryByRole('button', { name: /Biên nhận/i })).toBeNull();
  });

  // FR-34, SCR-13: gõ từ khóa không gọi API theo từng phím; lọc theo readerQuery hoặc status gửi đúng tham số, về trang 1 và xóa bộ lọc về mặc định.
  it('FR-34: không gọi API khi đang gõ từ khóa, gửi đúng status và readerQuery, đổi bộ lọc về trang 1 và xóa bộ lọc', async () => {
    const user = userEvent.setup({ delay: null });
    fetchFines.mockImplementation((params) =>
      Promise.resolve({
        items: [params.page === 1 ? FINE_DAMAGED_PAID : FINE_LATE_UNPAID],
        page: params.page,
        size: 20,
        totalItems: 25,
        totalPages: 2,
      }),
    );

    renderFinesPage();

    await waitFor(() => {
      expect(screen.getByText('DG000012')).toBeInTheDocument();
    });
    expect(fetchFines).toHaveBeenCalledTimes(1);

    await user.click(screen.getByTitle('2'));
    await waitFor(() => {
      expect(screen.getByText('DG000013')).toBeInTheDocument();
    });
    expect(fetchFines).toHaveBeenCalledTimes(2);
    expect(fetchFines.mock.calls[1][0].page).toBe(1);

    const readerInput = screen.getByLabelText('Tìm độc giả theo tên, mã thẻ hoặc email');
    await user.type(readerInput, '  DG000012  ');
    expect(fetchFines).toHaveBeenCalledTimes(2);

    await user.click(screen.getByRole('button', { name: /Tìm kiếm/i }));
    await waitFor(() => {
      expect(screen.getByText('DG000012')).toBeInTheDocument();
    });
    expect(fetchFines).toHaveBeenCalledTimes(3);
    expect(fetchFines.mock.calls[2][0]).toEqual({
      status: undefined,
      readerQuery: 'DG000012',
      page: 0,
      size: 20,
    });

    await user.click(screen.getByTitle('2'));
    await waitFor(() => {
      expect(screen.getByText('DG000013')).toBeInTheDocument();
    });
    expect(fetchFines).toHaveBeenCalledTimes(4);
    expect(fetchFines.mock.calls[3][0].page).toBe(1);

    await user.click(screen.getByRole('combobox', { name: 'Trạng thái khoản phạt' }));
    await user.click(await screen.findByTitle('Chưa đóng'));
    await waitFor(() => {
      expect(screen.getByText('DG000012')).toBeInTheDocument();
    });
    expect(fetchFines).toHaveBeenCalledTimes(5);
    expect(fetchFines.mock.calls[4][0]).toEqual({
      status: 'UNPAID',
      readerQuery: 'DG000012',
      page: 0,
      size: 20,
    });

    await user.click(screen.getByRole('button', { name: 'Xóa bộ lọc' }));
    await waitFor(() => {
      expect(fetchFines).toHaveBeenCalledTimes(6);
    });
    expect(fetchFines.mock.calls[5][0]).toEqual({
      status: undefined,
      readerQuery: undefined,
      page: 0,
      size: 20,
    });
    expect(readerInput).toHaveValue('');
  });

  // FR-34, NFR-09, SCR-13: đủ trạng thái đang tải, lỗi hiện nguyên văn message server kèm Thử lại, trạng thái rỗng và trang 403 khi API trả 403.
  it('FR-34: hiển thị trạng thái đang tải, lỗi kèm nguyên văn thông báo server và Thử lại, trạng thái rỗng và 403', async () => {
    const user = userEvent.setup({ delay: null });
    let rejectFirst;
    const firstPromise = new Promise((_resolve, reject) => {
      rejectFirst = reject;
    });
    const serverError = new ApiError({
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'Máy chủ thu phạt tạm thời quá tải',
    });
    const forbiddenError = new ApiError({
      status: 403,
      code: 'FORBIDDEN',
      message: 'Thiếu quyền FINE_MANAGE',
    });

    fetchFines
      .mockReturnValueOnce(firstPromise)
      .mockResolvedValueOnce({ items: [], page: 0, size: 20, totalItems: 0, totalPages: 0 })
      .mockRejectedValueOnce(forbiddenError);

    const { unmount } = renderFinesPage();
    expect(
      screen.getByRole('status', { name: 'Đang tải danh sách khoản phạt' }),
    ).toBeInTheDocument();

    rejectFirst(serverError);

    await waitFor(() => {
      expect(screen.getByText('Không tải được danh sách')).toBeInTheDocument();
    });
    expect(screen.getByText('Máy chủ thu phạt tạm thời quá tải')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Thử lại' }));
    await waitFor(() => {
      expect(screen.getByText('Không có khoản phạt nào')).toBeInTheDocument();
    });
    unmount();

    renderFinesPage();
    await waitFor(() => {
      expect(screen.getByText('403')).toBeInTheDocument();
    });
    expect(screen.getByText('Bạn không có quyền truy cập trang này.')).toBeInTheDocument();
  });

  // FR-34: phản hồi cũ về muộn không được ghi đè kết quả lọc mới hơn.
  it('FR-34: phản hồi cũ về muộn không ghi đè kết quả lọc mới hơn', async () => {
    const user = userEvent.setup({ delay: null });
    let resolveSlow;
    let resolveFast;
    let firstSignal;

    fetchFines.mockImplementation((params, options) => {
      if (params.status === 'PAID') {
        return new Promise((resolve) => {
          resolveFast = resolve;
        });
      }
      firstSignal = options?.signal;
      return new Promise((resolve) => {
        resolveSlow = resolve;
      });
    });

    renderFinesPage();

    await waitFor(() => {
      expect(resolveSlow).toBeTypeOf('function');
    });

    await user.click(screen.getByRole('combobox', { name: 'Trạng thái khoản phạt' }));
    await user.click(await screen.findByTitle('Đã đóng'));

    await waitFor(() => {
      expect(resolveFast).toBeTypeOf('function');
    });
    expect(firstSignal?.aborted).toBe(true);

    resolveFast({
      items: [FINE_DAMAGED_PAID],
      page: 0,
      size: 20,
      totalItems: 1,
      totalPages: 1,
    });

    await waitFor(() => {
      expect(screen.getByText('Trần Bình')).toBeInTheDocument();
    });

    resolveSlow({
      items: [FINE_LATE_UNPAID],
      page: 0,
      size: 20,
      totalItems: 1,
      totalPages: 1,
    });

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.getByText('Trần Bình')).toBeInTheDocument();
    expect(screen.queryByText('Nguyễn An')).not.toBeInTheDocument();
  });

  // FR-34: khi đang ở trang > 1 mà trang hiện tại trở nên rỗng, hook phải tự lùi về trang trước.
  it('FR-34: tự lùi về trang trước khi trang hiện tại rỗng ở trang lớn hơn 1', async () => {
    const user = userEvent.setup({ delay: null });
    fetchFines.mockImplementation((params) => {
      if (params.page === 1) {
        return Promise.resolve({
          items: [],
          page: 1,
          size: 20,
          totalItems: 20,
          totalPages: 1,
        });
      }
      return Promise.resolve({
        items: [FINE_LATE_UNPAID],
        page: 0,
        size: 20,
        totalItems: 25,
        totalPages: 2,
      });
    });

    renderFinesPage();
    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });

    await user.click(screen.getByTitle('2'));

    await waitFor(() => {
      expect(fetchFines.mock.calls.map(([callParams]) => callParams.page)).toEqual([0, 1, 0]);
    });
    expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
  });

  // FR-35, SCR-13: thu tiền là thao tác không hoàn tác nên phải xác nhận kèm số tiền và tên độc giả, hủy không gọi API, chặn bấm đúp và hiện số tiền theo phản hồi server.
  it('FR-35: xác nhận thu kèm số tiền và tên độc giả, hủy không gọi API, chặn bấm đúp và thông báo theo số tiền server trả về', async () => {
    const user = userEvent.setup({ delay: null });
    let resolvePay;
    const payPromise = new Promise((resolve) => {
      resolvePay = resolve;
    });

    fetchFines.mockResolvedValue({
      items: [FINE_LATE_UNPAID, FINE_DAMAGED_PAID],
      page: 0,
      size: 20,
      totalItems: 2,
      totalPages: 1,
    });
    payFine.mockReturnValue(payPromise);

    renderFinesPage();
    await waitFor(() => {
      expect(screen.getByText('DG000012')).toBeInTheDocument();
    });

    const payButton = screen.getByRole('button', { name: 'Thu tiền khoản phạt 101 của Nguyễn An' });
    await user.click(payButton);

    expect(payFine).not.toHaveBeenCalled();
    expect(await screen.findByText('Thu 15.000 đ tiền phạt của Nguyễn An?')).toBeInTheDocument();
    expect(screen.getByText('Thao tác này không thể hoàn tác.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Hủy' }));
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Xác nhận thu' })).not.toBeInTheDocument();
    });
    expect(payFine).not.toHaveBeenCalled();

    await user.click(payButton);
    const confirmButton = await screen.findByRole('button', { name: 'Xác nhận thu' });

    await user.click(confirmButton);
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(payButton).toBeDisabled();
    });
    expect(payFine).toHaveBeenCalledTimes(1);
    expect(payFine).toHaveBeenCalledWith(101);

    resolvePay({
      ...FINE_LATE_UNPAID,
      amount: 25000,
      status: 'PAID',
      paidAt: '2027-01-19T10:00:00+07:00',
      paidBy: 'thuthu01',
    });

    await waitFor(() => {
      expect(screen.getByText('Đã thu 25.000 đ')).toBeInTheDocument();
    });
    expect(screen.queryByText('Đã thu 15.000 đ')).not.toBeInTheDocument();
    expect(fetchFines).toHaveBeenCalledTimes(2);
  });

  // FR-35, SCR-13: 409 FINE_ALREADY_PAID báo khoản đã thu (hoặc câu mặc định) và tải lại bảng; 404 tải lại; lỗi khác hiện đủ message và mọi errors[].message; 403 không báo thêm.
  it('FR-35: xử lý lỗi 409 FINE_ALREADY_PAID, lỗi kèm danh sách errors, 404 tải lại và không báo trùng khi 403', async () => {
    const user = userEvent.setup({ delay: null });
    fetchFines.mockResolvedValue({
      items: [FINE_LATE_UNPAID],
      page: 0,
      size: 20,
      totalItems: 1,
      totalPages: 1,
    });

    const alreadyPaidWithMsg = new ApiError({
      status: 409,
      code: 'FINE_ALREADY_PAID',
      message: 'Khoản phạt đã được thủ thư khác thu',
      errors: [],
    });
    const alreadyPaidNoMsg = new ApiError({
      status: 409,
      code: 'FINE_ALREADY_PAID',
      message: '',
      errors: [],
    });
    const validationError = new ApiError({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Không thể thu tiền phạt',
      errors: [
        { field: null, code: 'AMOUNT_MISMATCH', message: 'Số tiền không hợp lệ' },
        { field: null, code: 'INVALID_STATE', message: 'Trạng thái khoản phạt không hợp lệ' },
      ],
    });
    const notFoundError = new ApiError({
      status: 404,
      code: 'NOT_FOUND',
      message: 'Không tìm thấy khoản phạt',
      errors: [],
    });
    const forbiddenError = new ApiError({
      status: 403,
      code: 'FORBIDDEN',
      message: 'Thiếu quyền thu tiền phạt',
      errors: [],
    });

    payFine
      .mockRejectedValueOnce(alreadyPaidWithMsg)
      .mockRejectedValueOnce(alreadyPaidNoMsg)
      .mockRejectedValueOnce(validationError)
      .mockRejectedValueOnce(notFoundError)
      .mockRejectedValueOnce(forbiddenError);

    renderFinesPage();
    await waitFor(() => {
      expect(screen.getByText('DG000012')).toBeInTheDocument();
    });

    const payButton = screen.getByRole('button', { name: 'Thu tiền khoản phạt 101 của Nguyễn An' });

    await user.click(payButton);
    await user.click(await screen.findByRole('button', { name: 'Xác nhận thu' }));
    await waitFor(() => {
      expect(screen.getByText('Khoản phạt đã được thủ thư khác thu')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Xác nhận thu' })).not.toBeInTheDocument();
    });
    expect(fetchFines).toHaveBeenCalledTimes(2);

    await user.click(payButton);
    await user.click(await screen.findByRole('button', { name: 'Xác nhận thu' }));
    await waitFor(() => {
      expect(screen.getByText('Khoản phạt này đã được thu.')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Xác nhận thu' })).not.toBeInTheDocument();
    });
    expect(fetchFines).toHaveBeenCalledTimes(3);

    await user.click(payButton);
    await user.click(await screen.findByRole('button', { name: 'Xác nhận thu' }));
    await waitFor(() => {
      expect(
        screen.getByText(
          'Không thể thu tiền phạt: Số tiền không hợp lệ; Trạng thái khoản phạt không hợp lệ',
        ),
      ).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Xác nhận thu' })).not.toBeInTheDocument();
    });
    expect(fetchFines).toHaveBeenCalledTimes(3);

    await user.click(payButton);
    await user.click(await screen.findByRole('button', { name: 'Xác nhận thu' }));
    await waitFor(() => {
      expect(screen.getByText('Không tìm thấy khoản phạt')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Xác nhận thu' })).not.toBeInTheDocument();
    });
    expect(fetchFines).toHaveBeenCalledTimes(4);

    await user.click(payButton);
    await user.click(await screen.findByRole('button', { name: 'Xác nhận thu' }));
    await waitFor(() => {
      expect(payFine).toHaveBeenCalledTimes(5);
    });
    await waitFor(() => {
      expect(payButton).toBeEnabled();
    });
    expect(screen.queryByText('Thiếu quyền thu tiền phạt')).not.toBeInTheDocument();
    expect(screen.queryByText('Không thu được tiền phạt.')).not.toBeInTheDocument();
    expect(fetchFines).toHaveBeenCalledTimes(4);
  });

  // FR-35, FR-34: khi đang lọc Chưa đóng và thu xong dòng cuối cùng ở trang 2, danh sách tự lùi về trang 1 và không bị kẹt trạng thái tải.
  it('FR-35: đang lọc Chưa đóng và thu dòng cuối ở trang 2 thì tự lùi về trang 1 và kết thúc trạng thái tải', async () => {
    const user = userEvent.setup({ delay: null });
    let isPageTwoPaid = false;

    fetchFines.mockImplementation((params) => {
      if (params.status === 'UNPAID' && params.page === 1) {
        return Promise.resolve({
          items: isPageTwoPaid ? [] : [FINE_LOST_UNPAID],
          page: 1,
          size: 20,
          totalItems: isPageTwoPaid ? 20 : 21,
          totalPages: isPageTwoPaid ? 1 : 2,
        });
      }
      return Promise.resolve({
        items: [FINE_LATE_UNPAID],
        page: 0,
        size: 20,
        totalItems: isPageTwoPaid ? 20 : 21,
        totalPages: isPageTwoPaid ? 1 : 2,
      });
    });

    payFine.mockImplementation(async () => {
      isPageTwoPaid = true;
      return {
        ...FINE_LOST_UNPAID,
        status: 'PAID',
        paidAt: '2027-01-19T11:00:00+07:00',
        paidBy: 'thuthu01',
      };
    });

    renderFinesPage();
    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('combobox', { name: 'Trạng thái khoản phạt' }));
    await user.click(await screen.findByTitle('Chưa đóng'));
    await waitFor(() => {
      expect(fetchFines).toHaveBeenCalledTimes(2);
    });

    await user.click(screen.getByTitle('2'));
    await waitFor(() => {
      expect(screen.getByText('Lê Cúc')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Thu tiền khoản phạt 103 của Lê Cúc' }));
    await user.click(await screen.findByRole('button', { name: 'Xác nhận thu' }));

    await waitFor(() => {
      expect(screen.getByText('Đã thu 120.000 đ')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(document.querySelector('.ant-spin-spinning')).not.toBeInTheDocument();
    });

    const unpaidCallPages = fetchFines.mock.calls
      .filter(([callParams]) => callParams.status === 'UNPAID')
      .map(([callParams]) => callParams.page);
    expect(unpaidCallPages).toEqual([0, 1, 1, 0]);
  });

  // FR-35: khi đang thu một khoản phạt thì nút Thu tiền ở các dòng chưa đóng khác phải bị vô hiệu để tránh thu chồng và bật lại sau khi hoàn tất.
  it('FR-35: khi đang thu một khoản thì nút Thu tiền ở dòng chưa đóng khác bị vô hiệu và bật lại sau khi xong', async () => {
    const user = userEvent.setup({ delay: null });
    let resolvePay;
    const payPromise = new Promise((resolve) => {
      resolvePay = resolve;
    });

    fetchFines
      .mockResolvedValueOnce({
        items: [FINE_LATE_UNPAID, FINE_LOST_UNPAID],
        page: 0,
        size: 20,
        totalItems: 2,
        totalPages: 1,
      })
      .mockResolvedValueOnce({
        items: [FINE_LOST_UNPAID],
        page: 0,
        size: 20,
        totalItems: 1,
        totalPages: 1,
      });
    payFine.mockReturnValue(payPromise);

    renderFinesPage();
    await waitFor(() => {
      expect(screen.getByText('DG000012')).toBeInTheDocument();
    });

    const payFirstButton = screen.getByRole('button', {
      name: 'Thu tiền khoản phạt 101 của Nguyễn An',
    });
    const paySecondButton = screen.getByRole('button', {
      name: 'Thu tiền khoản phạt 103 của Lê Cúc',
    });
    expect(payFirstButton).toBeEnabled();
    expect(paySecondButton).toBeEnabled();

    await user.click(payFirstButton);
    await user.click(await screen.findByRole('button', { name: 'Xác nhận thu' }));

    await waitFor(() => {
      expect(payFirstButton).toBeDisabled();
      expect(paySecondButton).toBeDisabled();
    });
    expect(payFine).toHaveBeenCalledTimes(1);

    resolvePay({
      ...FINE_LATE_UNPAID,
      status: 'PAID',
      paidAt: '2027-01-19T10:00:00+07:00',
      paidBy: 'thuthu01',
    });

    await waitFor(() => {
      expect(screen.getByText('Đã thu 15.000 đ')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Thu tiền khoản phạt 103 của Lê Cúc' }),
      ).toBeEnabled();
    });
  });

  // FR-36, SCR-13: nút Biên nhận chỉ hiện ở khoản đã đóng, gọi downloadFineReceipt đúng id, chặn bấm đúp và trạng thái đang tải độc lập theo từng dòng.
  it('FR-36: tải biên nhận đúng id, chặn bấm đúp trên cùng dòng và tải song song độc lập giữa các dòng đã đóng', async () => {
    const user = userEvent.setup({ delay: null });
    let resolveFirstReceipt;
    let resolveSecondReceipt;

    fetchFines.mockResolvedValue({
      items: [FINE_LATE_UNPAID, FINE_DAMAGED_PAID, FINE_LATE_PAID],
      page: 0,
      size: 20,
      totalItems: 3,
      totalPages: 1,
    });
    downloadFineReceipt.mockImplementation((id) => {
      if (id === 102) {
        return new Promise((resolve) => {
          resolveFirstReceipt = resolve;
        });
      }
      return new Promise((resolve) => {
        resolveSecondReceipt = resolve;
      });
    });

    renderFinesPage();
    await waitFor(() => {
      expect(screen.getByText('DG000013')).toBeInTheDocument();
    });

    expect(screen.queryByRole('button', { name: /Tải biên nhận khoản phạt 101/i })).toBeNull();

    const firstReceiptButton = screen.getByRole('button', {
      name: 'Tải biên nhận khoản phạt 102 của Trần Bình',
    });
    const secondReceiptButton = screen.getByRole('button', {
      name: 'Tải biên nhận khoản phạt 104 của Phạm Dũng',
    });

    await user.click(firstReceiptButton);
    fireEvent.click(firstReceiptButton);

    await waitFor(() => {
      expect(firstReceiptButton).toBeDisabled();
      expect(firstReceiptButton).toHaveClass('ant-btn-loading');
    });
    expect(secondReceiptButton).toBeEnabled();
    expect(secondReceiptButton).not.toHaveClass('ant-btn-loading');
    expect(downloadFineReceipt).toHaveBeenCalledTimes(1);
    expect(downloadFineReceipt).toHaveBeenCalledWith(
      102,
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );

    await user.click(secondReceiptButton);
    await waitFor(() => {
      expect(secondReceiptButton).toBeDisabled();
      expect(secondReceiptButton).toHaveClass('ant-btn-loading');
    });
    expect(downloadFineReceipt).toHaveBeenCalledTimes(2);
    expect(downloadFineReceipt).toHaveBeenNthCalledWith(
      2,
      104,
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );

    resolveFirstReceipt({ blob: new Blob(['%PDF']), filename: 'bien-nhan-102.pdf' });
    await waitFor(() => {
      expect(firstReceiptButton).toBeEnabled();
      expect(firstReceiptButton).not.toHaveClass('ant-btn-loading');
    });
    expect(secondReceiptButton).toBeDisabled();
    expect(secondReceiptButton).toHaveClass('ant-btn-loading');

    resolveSecondReceipt({ blob: new Blob(['%PDF']), filename: 'bien-nhan-104.pdf' });
    await waitFor(() => {
      expect(secondReceiptButton).toBeEnabled();
      expect(secondReceiptButton).not.toHaveClass('ant-btn-loading');
    });
  });

  // FR-36, SCR-13: lỗi tải biên nhận (kể cả 403 của GET) phải hiện "Không tải được biên nhận" kèm message và errors server, sau lỗi nút bấm lại được.
  it('FR-36: lỗi tải biên nhận hiện thông báo kèm message, errors server kể cả 403 và cho phép bấm thử lại', async () => {
    const user = userEvent.setup({ delay: null });
    fetchFines.mockResolvedValue({
      items: [FINE_DAMAGED_PAID],
      page: 0,
      size: 20,
      totalItems: 1,
      totalPages: 1,
    });

    const notPaidError = new ApiError({
      status: 400,
      code: 'FINE_NOT_PAID',
      message: 'Khoản phạt chưa được thu',
      errors: [{ field: null, code: 'NOT_PAID', message: 'Cần thu tiền trước khi in' }],
    });
    const forbiddenError = new ApiError({
      status: 403,
      code: 'FORBIDDEN',
      message: 'Bạn không có quyền tải biên nhận',
      errors: [],
    });

    downloadFineReceipt
      .mockRejectedValueOnce(notPaidError)
      .mockRejectedValueOnce(forbiddenError)
      .mockResolvedValueOnce({ blob: new Blob(['%PDF']), filename: 'bien-nhan-102.pdf' });

    renderFinesPage();
    await waitFor(() => {
      expect(screen.getByText('DG000013')).toBeInTheDocument();
    });

    const receiptButton = screen.getByRole('button', {
      name: 'Tải biên nhận khoản phạt 102 của Trần Bình',
    });

    await user.click(receiptButton);
    await waitFor(() => {
      expect(
        screen.getByText(
          'Không tải được biên nhận: Khoản phạt chưa được thu: Cần thu tiền trước khi in',
        ),
      ).toBeInTheDocument();
    });
    expect(receiptButton).toBeEnabled();

    await user.click(receiptButton);
    await waitFor(() => {
      expect(
        screen.getByText('Không tải được biên nhận: Bạn không có quyền tải biên nhận'),
      ).toBeInTheDocument();
    });
    expect(receiptButton).toBeEnabled();

    await user.click(receiptButton);
    await waitFor(() => {
      expect(downloadFineReceipt).toHaveBeenCalledTimes(3);
    });
    await waitFor(() => {
      expect(receiptButton).toBeEnabled();
    });
  });
});
