import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { ApiError } from '../api/apiClient';
import { fetchOpenLoanItem, returnLoanItems } from '../api/loansApi';
import { GUEST_AUTH_STATE } from '../auth/authContext';
import { AuthProvider } from '../auth/AuthProvider';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { appTheme } from '../theme/themeConfig';
import { ReturnBooksPage } from './ReturnBooksPage';

vi.mock('../api/loansApi', () => ({
  fetchOpenLoanItem: vi.fn(),
  returnLoanItems: vi.fn(),
}));

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function buildOpenLoanItem({
  id,
  barcode,
  title,
  cardNumber = 'DG000001',
  fullName = 'Nguyễn An',
  dueDate = '2027-01-15',
  overdueDays = 0,
  estimatedLateFee = 0,
}) {
  return {
    loanId: 100 + id,
    item: {
      id,
      book: { id: 200 + id, title, coverUrl: null },
      barcode,
      borrowedDate: '2027-01-01',
      dueDate,
      renewalCount: 0,
      returnedAt: null,
      returnCondition: null,
      overdueDays,
    },
    reader: {
      id: 10 + id,
      cardNumber,
      fullName,
    },
    overdueDays,
    estimatedLateFee,
  };
}

function renderReturnBooksRoute(permissions = ['LOAN_RETURN']) {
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
          <MemoryRouter initialEntries={['/muon-tra/tra']}>
            <Routes>
              <Route
                path="/muon-tra/tra"
                element={
                  <ProtectedRoute permission="LOAN_RETURN">
                    <ReturnBooksPage />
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

const ITEM_ONE = buildOpenLoanItem({
  id: 1,
  barcode: 'BC001',
  title: 'Clean Code',
  cardNumber: 'DG000001',
  fullName: 'Nguyễn An',
  dueDate: '2027-01-10',
  overdueDays: 2,
  estimatedLateFee: 10000,
});

const ITEM_TWO = buildOpenLoanItem({
  id: 2,
  barcode: 'BC002',
  title: 'Lập trình Java',
  cardNumber: 'DG000002',
  fullName: 'Trần Bình',
  dueDate: '2027-01-08',
  overdueDays: 4,
  estimatedLateFee: 20000,
});

const ITEM_THREE = buildOpenLoanItem({
  id: 3,
  barcode: 'BC003',
  title: 'Cấu trúc dữ liệu',
  cardNumber: 'DG000003',
  fullName: 'Lê Cúc',
  dueDate: '2027-01-25',
  overdueDays: 0,
  estimatedLateFee: 0,
});

const RETURN_RESULT_WITH_FINES = {
  items: [
    {
      ...ITEM_ONE.item,
      returnedAt: '2027-01-15T09:30:00+07:00',
      returnCondition: 'DAMAGED',
    },
    {
      ...ITEM_TWO.item,
      returnedAt: '2027-01-15T18:00:00Z',
      returnCondition: 'GOOD',
    },
  ],
  fines: [
    {
      id: 51,
      reader: ITEM_ONE.reader,
      book: { id: 201, title: 'Clean Code' },
      barcode: 'BC001',
      type: 'LATE',
      amount: 10000,
      status: 'UNPAID',
      createdAt: '2027-01-15T09:30:00+07:00',
      paidAt: null,
      paidBy: null,
    },
    {
      id: 52,
      reader: ITEM_ONE.reader,
      book: { id: 201, title: 'Clean Code' },
      barcode: 'BC001',
      type: 'DAMAGED',
      amount: 50000,
      status: 'UNPAID',
      createdAt: '2027-01-15T09:30:00+07:00',
      paidAt: null,
      paidBy: null,
    },
  ],
  // Giá trị cố tình khác tổng các dòng để chứng minh giao diện lấy totalFine từ server.
  totalFine: 65000,
};

describe('ReturnBooksPage (FR-28, FR-29, SCR-11)', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  // FR-28, FR-05, SCR-11: thiếu quyền LOAN_RETURN phải bị chặn bằng 403; người có quyền thấy trạng thái rỗng, ô quét tự focus và bỏ qua mã rỗng.
  it('chặn người thiếu quyền LOAN_RETURN, tự focus ô quét khi mở trang và bỏ qua mã rỗng (FR-28)', async () => {
    const user = userEvent.setup({ delay: null });

    const { unmount } = renderReturnBooksRoute(['LOAN_CREATE']);
    expect(screen.getByText('403')).toBeInTheDocument();
    expect(fetchOpenLoanItem).not.toHaveBeenCalled();
    unmount();

    renderReturnBooksRoute(['LOAN_RETURN']);

    expect(screen.getByRole('heading', { name: 'Trả sách' })).toBeInTheDocument();
    expect(screen.getByText(/Chưa quét cuốn sách nào/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xác nhận trả' })).not.toBeInTheDocument();

    const scanInput = screen.getByLabelText('Mã vạch bản sao');
    expect(scanInput).toHaveFocus();

    await user.type(scanInput, '   {Enter}');
    expect(fetchOpenLoanItem).not.toHaveBeenCalled();
    expect(scanInput).toHaveValue('');
    expect(scanInput).toHaveFocus();
  });

  // FR-28, FR-29, SCR-11: quét từng mã thêm đủ cột (gồm Tình trạng mặc định Bình thường), ghi chú phạt hư hỏng/mất, cộng tổng phạt dự kiến và giữ focus.
  it('thêm dòng sách khi quét, hiển thị cột tình trạng mặc định, cộng tổng phạt dự kiến và giữ focus (FR-28)', async () => {
    const user = userEvent.setup({ delay: null });
    fetchOpenLoanItem.mockResolvedValueOnce(ITEM_ONE).mockResolvedValueOnce(ITEM_TWO);

    renderReturnBooksRoute();

    const scanInput = screen.getByLabelText('Mã vạch bản sao');
    await user.type(scanInput, ' BC001 {Enter}');

    expect(scanInput).toHaveValue('');
    expect(scanInput).toHaveFocus();

    await waitFor(() => {
      expect(screen.getByText('Clean Code')).toBeInTheDocument();
    });
    expect(fetchOpenLoanItem).toHaveBeenCalledWith('BC001');
    expect(screen.getByText('BC001')).toBeInTheDocument();
    expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    expect(screen.getByText('DG000001')).toBeInTheDocument();
    expect(screen.getByText('10/01/2027')).toBeInTheDocument();
    expect(screen.getByText('2 ngày')).toBeInTheDocument();
    expect(screen.getByText('10.000 đ')).toBeInTheDocument();
    expect(screen.getByText('Tổng phạt dự kiến: 10.000 đ')).toBeInTheDocument();

    await user.type(scanInput, 'BC002{Enter}');

    expect(scanInput).toHaveValue('');
    expect(scanInput).toHaveFocus();

    await waitFor(() => {
      expect(screen.getByText('Lập trình Java')).toBeInTheDocument();
    });
    expect(screen.getByText('Tổng phạt dự kiến: 30.000 đ')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Tình trạng' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Tình trạng sách BC001' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Tình trạng sách BC002' })).toBeInTheDocument();
    expect(
      screen.getByText('Phạt hư hỏng hoặc mất được tính khi xác nhận trả sách.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xác nhận trả' })).toBeEnabled();
  });

  // FR-28, SCR-11: thủ thư quét liên tiếp nhiều cuốn tại quầy khi mạng chậm không được mất mã nào và thứ tự dòng phải khớp thứ tự quét.
  it('quét liên tiếp nhiều mã khi request chưa trả về không mất mã và giữ đúng thứ tự quét (FR-28)', async () => {
    const user = userEvent.setup({ delay: null });
    const first = createDeferred();
    const second = createDeferred();
    const third = createDeferred();

    fetchOpenLoanItem
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise)
      .mockReturnValueOnce(third.promise);

    renderReturnBooksRoute();

    const scanInput = screen.getByLabelText('Mã vạch bản sao');

    await user.type(scanInput, 'BC001{Enter}');
    expect(scanInput).toBeEnabled();
    expect(scanInput).toHaveValue('');
    expect(scanInput).toHaveFocus();

    await user.type(scanInput, 'BC002{Enter}');
    expect(scanInput).toBeEnabled();

    await user.type(scanInput, 'BC003{Enter}');
    expect(scanInput).toBeEnabled();

    expect(fetchOpenLoanItem).toHaveBeenCalledTimes(3);
    expect(screen.getByRole('status')).toHaveTextContent('Đang tra cứu 3 mã vạch...');

    // Phản hồi về ngược thứ tự quét: BC003 -> BC001 -> BC002.
    third.resolve(ITEM_THREE);
    await waitFor(() => {
      expect(screen.getByText('BC003')).toBeInTheDocument();
    });
    expect(screen.getByRole('status')).toHaveTextContent('Đang tra cứu 2 mã vạch...');

    first.resolve(ITEM_ONE);
    second.resolve(ITEM_TWO);

    await waitFor(() => {
      expect(screen.getByText('BC002')).toBeInTheDocument();
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    const dataRows = screen.getAllByRole('row').filter((row) => row.closest('tbody') !== null);
    expect(dataRows).toHaveLength(3);
    expect(within(dataRows[0]).getByText('BC001')).toBeInTheDocument();
    expect(within(dataRows[1]).getByText('BC002')).toBeInTheDocument();
    expect(within(dataRows[2]).getByText('BC003')).toBeInTheDocument();
  });

  // FR-28, SCR-11: quét trùng mã (không phân biệt hoa thường) khi request đầu chưa trả về chỉ gọi API một lần và cảnh báo không mở hộp thoại.
  it('chặn quét trùng khi mã đang chờ tải và khi đã có trong danh sách, chỉ gọi API 1 lần (FR-28)', async () => {
    const user = userEvent.setup({ delay: null });
    const pending = createDeferred();
    fetchOpenLoanItem.mockReturnValueOnce(pending.promise);

    renderReturnBooksRoute();

    const scanInput = screen.getByLabelText('Mã vạch bản sao');
    await user.type(scanInput, 'BC001{Enter}');
    await user.type(scanInput, 'bc001{Enter}');

    expect(fetchOpenLoanItem).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Mã bc001 đã có trong danh sách')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(scanInput).toHaveValue('');
    expect(scanInput).toHaveFocus();

    pending.resolve(ITEM_ONE);
    await waitFor(() => {
      expect(screen.getByText('Clean Code')).toBeInTheDocument();
    });

    await user.type(scanInput, 'BC001{Enter}');
    expect(fetchOpenLoanItem).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Mã BC001 đã có trong danh sách')).toBeInTheDocument();
  });

  // FR-28, SCR-11: 404 cảnh báo không có lượt mượn đang mở và cho quét lại; lỗi khác hiện nguyên văn server; 403 chuyển trang 403.
  it('xử lý lỗi 404 cho phép quét lại, hiện lỗi khác kèm errors và hiển thị 403 khi thiếu quyền API (FR-28)', async () => {
    const user = userEvent.setup({ delay: null });
    fetchOpenLoanItem
      .mockRejectedValueOnce(
        new ApiError({
          status: 404,
          code: 'NOT_FOUND',
          message: 'Không tìm thấy lượt mượn',
        }),
      )
      .mockResolvedValueOnce(ITEM_ONE)
      .mockRejectedValueOnce(
        new ApiError({
          status: 400,
          code: 'VALIDATION_ERROR',
          message: 'Mã vạch không hợp lệ',
          errors: [{ field: 'barcode', code: 'INVALID', message: 'Sai định dạng mã' }],
        }),
      )
      .mockRejectedValueOnce(
        new ApiError({
          status: 403,
          code: 'FORBIDDEN',
          message: 'Thiếu quyền trả sách',
        }),
      );

    renderReturnBooksRoute();

    const scanInput = screen.getByLabelText('Mã vạch bản sao');
    await user.type(scanInput, 'BC001{Enter}');

    expect(
      await screen.findByText('Không có lượt mượn đang mở cho mã vạch BC001'),
    ).toBeInTheDocument();
    expect(scanInput).toHaveValue('');
    expect(scanInput).toHaveFocus();

    // Quét lại mã sau khi bị 404 phải gọi lại API và thêm dòng thành công.
    await user.type(scanInput, 'BC001{Enter}');
    await waitFor(() => {
      expect(screen.getByText('Clean Code')).toBeInTheDocument();
    });
    expect(fetchOpenLoanItem).toHaveBeenCalledTimes(2);

    await user.type(scanInput, 'BAD01{Enter}');
    expect(
      await screen.findByText('BAD01: Mã vạch không hợp lệ (Sai định dạng mã)'),
    ).toBeInTheDocument();

    await user.type(scanInput, 'BC999{Enter}');
    await waitFor(() => {
      expect(screen.getByText('403')).toBeInTheDocument();
    });
  });

  // FR-28, SCR-11: xóa dòng khỏi danh sách phải đưa focus về ô quét, cập nhật tổng phạt và cho phép quét lại chính mã vừa xóa.
  it('xóa dòng đưa focus về ô quét, cập nhật tổng phạt và cho phép quét lại mã đã xóa (FR-28)', async () => {
    const user = userEvent.setup({ delay: null });
    fetchOpenLoanItem
      .mockResolvedValueOnce(ITEM_ONE)
      .mockResolvedValueOnce(ITEM_TWO)
      .mockResolvedValueOnce(ITEM_ONE);

    renderReturnBooksRoute();

    const scanInput = screen.getByLabelText('Mã vạch bản sao');
    await user.type(scanInput, 'BC001{Enter}');
    await user.type(scanInput, 'BC002{Enter}');

    await waitFor(() => {
      expect(screen.getByText('Tổng phạt dự kiến: 30.000 đ')).toBeInTheDocument();
    });

    const removeButton = screen.getByRole('button', { name: 'Xóa BC001 - Clean Code' });
    await user.click(removeButton);

    expect(screen.queryByText('Clean Code')).not.toBeInTheDocument();
    expect(screen.getByText('Tổng phạt dự kiến: 20.000 đ')).toBeInTheDocument();
    expect(scanInput).toHaveFocus();

    // Mã đã xóa phải quét lại được.
    await user.type(scanInput, 'BC001{Enter}');
    await waitFor(() => {
      expect(screen.getByText('Clean Code')).toBeInTheDocument();
    });
    expect(fetchOpenLoanItem).toHaveBeenCalledTimes(3);
    expect(screen.getByText('Tổng phạt dự kiến: 30.000 đ')).toBeInTheDocument();
  });

  // FR-29, SCR-11: gửi đúng danh sách loanItemId và tình trạng theo thứ tự dòng; màn kết quả lấy tổng tiền phạt từ server; link thu phạt hiện khi có FINE_MANAGE; Phiếu trả mới reset và focus ô quét.
  it('xác nhận trả gửi đúng payload theo thứ tự, hiện kết quả theo totalFine server và Phiếu trả mới đưa focus về ô quét (FR-29)', async () => {
    const user = userEvent.setup({ delay: null });
    fetchOpenLoanItem.mockResolvedValueOnce(ITEM_ONE).mockResolvedValueOnce(ITEM_TWO);
    returnLoanItems.mockResolvedValueOnce(RETURN_RESULT_WITH_FINES);

    renderReturnBooksRoute(['LOAN_RETURN', 'FINE_MANAGE']);

    const scanInput = screen.getByLabelText('Mã vạch bản sao');
    await user.type(scanInput, 'BC001{Enter}');
    await user.type(scanInput, 'BC002{Enter}');

    await waitFor(() => {
      expect(screen.getByText('Lập trình Java')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('combobox', { name: 'Tình trạng sách BC001' }));
    await user.click(await screen.findByTitle('Hư hỏng'));

    await user.click(screen.getByRole('button', { name: 'Xác nhận trả' }));
    await user.click(await screen.findByRole('button', { name: 'Xác nhận' }));

    await waitFor(() => {
      expect(screen.getByText('Đã xác nhận trả sách thành công')).toBeInTheDocument();
    });

    expect(returnLoanItems).toHaveBeenCalledTimes(1);
    expect(returnLoanItems).toHaveBeenCalledWith([
      { loanItemId: 1, condition: 'DAMAGED' },
      { loanItemId: 2, condition: 'GOOD' },
    ]);

    // Màn kết quả thay thế ô quét, hiện ngày trả theo giờ Việt Nam và tổng phạt lấy thẳng từ totalFine của server.
    expect(screen.queryByLabelText('Mã vạch bản sao')).not.toBeInTheDocument();
    expect(screen.getByText('15/01/2027')).toBeInTheDocument();
    expect(screen.getByText('16/01/2027')).toBeInTheDocument();
    expect(screen.getByText('Trả trễ')).toBeInTheDocument();
    expect(screen.getByText('Tổng tiền phạt: 65.000 đ')).toBeInTheDocument();

    const fineLink = screen.getByRole('link', { name: 'Đi tới thu tiền phạt' });
    expect(fineLink).toHaveAttribute('href', '/muon-tra/phat');

    await user.click(screen.getByRole('button', { name: 'Phiếu trả mới' }));

    expect(screen.getByText(/Chưa quét cuốn sách nào/)).toBeInTheDocument();
    expect(screen.getByLabelText('Mã vạch bản sao')).toHaveFocus();
  });

  // FR-29, SCR-11: khi còn mã đang tra cứu phải vô hiệu nút xác nhận kèm lý do và chặn gửi kể cả khi quét thêm lúc Popconfirm đang mở.
  it('không cho xác nhận trả khi còn mã đang tra cứu, kể cả khi quét thêm trong lúc Popconfirm đang mở (FR-29)', async () => {
    const user = userEvent.setup({ delay: null });
    const pendingSecond = createDeferred();
    const pendingThird = createDeferred();

    fetchOpenLoanItem
      .mockResolvedValueOnce(ITEM_ONE)
      .mockReturnValueOnce(pendingSecond.promise)
      .mockReturnValueOnce(pendingThird.promise);

    renderReturnBooksRoute();

    const scanInput = screen.getByLabelText('Mã vạch bản sao');
    await user.type(scanInput, 'BC001{Enter}');
    await waitFor(() => {
      expect(screen.getByText('Clean Code')).toBeInTheDocument();
    });

    await user.type(scanInput, 'BC002{Enter}');
    expect(screen.getByRole('button', { name: 'Xác nhận trả' })).toBeDisabled();
    expect(screen.getByText('Đang tra cứu mã vạch, chưa thể xác nhận trả.')).toBeInTheDocument();

    pendingSecond.resolve(ITEM_TWO);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Xác nhận trả' })).toBeEnabled();
    });

    // Mở Popconfirm rồi quét thêm mã thứ 3 khi Popconfirm đang mở: đồng ý cũng không được gửi.
    await user.click(screen.getByRole('button', { name: 'Xác nhận trả' }));
    const confirmButton = await screen.findByRole('button', { name: 'Xác nhận' });

    act(() => {
      scanInput.focus();
    });
    await user.keyboard('BC003{Enter}');
    expect(fetchOpenLoanItem).toHaveBeenCalledWith('BC003');
    expect(confirmButton).toBeDisabled();
    await user.click(confirmButton);

    expect(returnLoanItems).not.toHaveBeenCalled();
  });

  // FR-29, SCR-11: chặn bấm gửi hai lần và khóa mọi thao tác thêm/xóa/đổi tình trạng trong lúc đang gửi xác nhận trả.
  it('chặn gửi hai lần và khóa ô quét, xóa, đổi tình trạng trong lúc đang gửi trả sách (FR-29)', async () => {
    const user = userEvent.setup({ delay: null });
    const submitDeferred = createDeferred();
    fetchOpenLoanItem.mockResolvedValueOnce(ITEM_ONE);
    returnLoanItems.mockReturnValueOnce(submitDeferred.promise);

    renderReturnBooksRoute();

    const scanInput = screen.getByLabelText('Mã vạch bản sao');
    await user.type(scanInput, 'BC001{Enter}');
    await waitFor(() => {
      expect(screen.getByText('Clean Code')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Xác nhận trả' }));
    const confirmButton = await screen.findByRole('button', { name: 'Xác nhận' });

    await user.click(confirmButton);
    await user.click(confirmButton);

    expect(returnLoanItems).toHaveBeenCalledTimes(1);
    expect(scanInput).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Xóa BC001 - Clean Code' })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: 'Tình trạng sách BC001' })).toBeDisabled();

    submitDeferred.resolve({
      items: [
        {
          ...ITEM_ONE.item,
          returnedAt: '2027-01-15T09:30:00+07:00',
          returnCondition: 'GOOD',
        },
      ],
      fines: [],
      totalFine: 0,
    });

    await waitFor(() => {
      expect(screen.getByText('Đã xác nhận trả sách thành công')).toBeInTheDocument();
    });
  });

  // FR-29, SCR-11: lỗi ALREADY_RETURNED giữ nguyên danh sách và tình trạng, hiện Alert và đánh dấu đúng dòng lỗi theo danh sách đã gửi, vẫn xóa được và bỏ lỗi cũ khi sửa; 403 không báo lần hai.
  it('xử lý lỗi ALREADY_RETURNED đúng dòng, giữ danh sách, xóa dòng lỗi bỏ cảnh báo cũ và không báo lặp 403 (FR-29)', async () => {
    const user = userEvent.setup({ delay: null });
    fetchOpenLoanItem.mockResolvedValueOnce(ITEM_ONE).mockResolvedValueOnce(ITEM_TWO);
    returnLoanItems
      .mockRejectedValueOnce(
        new ApiError({
          status: 400,
          code: 'ALREADY_RETURNED',
          message: 'Một số sách đã được trả',
          errors: [
            {
              field: 'items[1].loanItemId',
              code: 'ALREADY_RETURNED',
              message: 'Bản sao BC002 đã được trả trước đó',
            },
          ],
        }),
      )
      .mockRejectedValueOnce(
        new ApiError({
          status: 403,
          code: 'FORBIDDEN',
          message: 'Thiếu quyền trả sách',
        }),
      );

    renderReturnBooksRoute();

    const scanInput = screen.getByLabelText('Mã vạch bản sao');
    await user.type(scanInput, 'BC001{Enter}');
    await user.type(scanInput, 'BC002{Enter}');
    await waitFor(() => {
      expect(screen.getByText('Lập trình Java')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('combobox', { name: 'Tình trạng sách BC001' }));
    await user.click(await screen.findByTitle('Mất'));

    await user.click(screen.getByRole('button', { name: 'Xác nhận trả' }));
    await user.click(await screen.findByRole('button', { name: 'Xác nhận' }));

    await waitFor(() => {
      expect(screen.getByText('Không xác nhận trả sách được')).toBeInTheDocument();
    });
    expect(screen.getByText('Một số sách đã được trả')).toBeInTheDocument();

    // Giữ nguyên danh sách và tình trạng đã chọn; đánh dấu đúng dòng 1 (BC002), không đánh dấu dòng 0 (BC001).
    const dataRows = screen.getAllByRole('row').filter((row) => row.closest('tbody') !== null);
    expect(dataRows).toHaveLength(2);
    expect(within(dataRows[0]).getByText('Mất')).toBeInTheDocument();
    expect(
      within(dataRows[0]).queryByText('Bản sao BC002 đã được trả trước đó'),
    ).not.toBeInTheDocument();
    expect(within(dataRows[1]).getByText('Bản sao BC002 đã được trả trước đó')).toBeInTheDocument();

    // Gửi lỗi xong, máy quét phải dùng tiếp được ngay.
    await waitFor(() => {
      expect(scanInput).toHaveFocus();
    });

    // Xóa dòng lỗi đi phải xóa luôn thông báo lỗi cũ không còn đúng.
    await user.click(screen.getByRole('button', { name: 'Xóa BC002 - Lập trình Java' }));
    expect(screen.queryByText('Lập trình Java')).not.toBeInTheDocument();
    expect(screen.queryByText('Không xác nhận trả sách được')).not.toBeInTheDocument();

    // 403 khi ghi đã được ApiFeedbackBridge xử lý chung nên không hiện Alert lỗi lần hai.
    await user.click(screen.getByRole('button', { name: 'Xác nhận trả' }));
    await user.click(await screen.findByRole('button', { name: 'Xác nhận' }));
    await waitFor(() => {
      expect(returnLoanItems).toHaveBeenCalledTimes(2);
    });
    expect(screen.queryByText('Không xác nhận trả sách được')).not.toBeInTheDocument();
    expect(screen.getByText('Clean Code')).toBeInTheDocument();
  });

  // FR-29, FR-05, SCR-11: khi không phát sinh phạt hiện đúng thông báo và ẩn link thu phạt; thiếu quyền FINE_MANAGE cũng ẩn link thu phạt dù có phạt.
  it('hiển thị Không phát sinh khoản phạt nào khi không có phạt và ẩn link thu phạt khi không có phạt hoặc thiếu FINE_MANAGE (FR-29)', async () => {
    const user = userEvent.setup({ delay: null });
    fetchOpenLoanItem.mockResolvedValueOnce(ITEM_THREE);
    returnLoanItems.mockResolvedValueOnce({
      items: [
        {
          ...ITEM_THREE.item,
          returnedAt: '2027-01-15T09:30:00+07:00',
          returnCondition: 'GOOD',
        },
      ],
      fines: [],
      totalFine: 0,
    });

    const { unmount } = renderReturnBooksRoute(['LOAN_RETURN', 'FINE_MANAGE']);

    await user.type(screen.getByLabelText('Mã vạch bản sao'), 'BC003{Enter}');
    await waitFor(() => {
      expect(screen.getByText('Cấu trúc dữ liệu')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Xác nhận trả' }));
    await user.click(await screen.findByRole('button', { name: 'Xác nhận' }));

    await waitFor(() => {
      expect(screen.getByText('Không phát sinh khoản phạt nào')).toBeInTheDocument();
    });
    expect(screen.queryByRole('link', { name: 'Đi tới thu tiền phạt' })).not.toBeInTheDocument();
    unmount();

    // Có khoản phạt nhưng chỉ có LOAN_RETURN (không có FINE_MANAGE): vẫn ẩn link thu tiền phạt.
    fetchOpenLoanItem.mockResolvedValueOnce(ITEM_ONE);
    returnLoanItems.mockResolvedValueOnce(RETURN_RESULT_WITH_FINES);

    renderReturnBooksRoute(['LOAN_RETURN']);

    await user.type(screen.getByLabelText('Mã vạch bản sao'), 'BC001{Enter}');
    await waitFor(() => {
      expect(screen.getByText('Clean Code')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Xác nhận trả' }));
    await user.click(await screen.findByRole('button', { name: 'Xác nhận' }));

    await waitFor(() => {
      expect(screen.getByText('Tổng tiền phạt: 65.000 đ')).toBeInTheDocument();
    });
    expect(screen.queryByRole('link', { name: 'Đi tới thu tiền phạt' })).not.toBeInTheDocument();
  });
});
