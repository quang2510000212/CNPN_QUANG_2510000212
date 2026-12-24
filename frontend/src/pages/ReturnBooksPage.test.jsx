import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { ApiError } from '../api/apiClient';
import { fetchOpenLoanItem } from '../api/loansApi';
import { GUEST_AUTH_STATE } from '../auth/authContext';
import { AuthProvider } from '../auth/AuthProvider';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { appTheme } from '../theme/themeConfig';
import { ReturnBooksPage } from './ReturnBooksPage';

vi.mock('../api/loansApi', () => ({
  fetchOpenLoanItem: vi.fn(),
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

describe('ReturnBooksPage (FR-28, SCR-11)', () => {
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

    const scanInput = screen.getByLabelText('Mã vạch bản sao');
    expect(scanInput).toHaveFocus();

    await user.type(scanInput, '   {Enter}');
    expect(fetchOpenLoanItem).not.toHaveBeenCalled();
    expect(scanInput).toHaveValue('');
    expect(scanInput).toHaveFocus();
  });

  // FR-28, SCR-11: quét từng mã thêm đủ cột thông tin từ server, cộng tổng phạt dự kiến, xóa trắng ô và giữ focus sau mỗi lần Enter.
  it('thêm dòng sách khi quét, cộng tổng phạt dự kiến và giữ focus sau khi xóa trắng ô quét (FR-28)', async () => {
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
    expect(screen.queryByText('Tình trạng')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Xác nhận trả/i })).not.toBeInTheDocument();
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
});
