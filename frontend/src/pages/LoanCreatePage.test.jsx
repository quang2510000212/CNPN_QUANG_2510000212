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
import { LoanCreatePage } from './LoanCreatePage';

function createJsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => JSON.stringify(data),
  };
}

function renderLoanCreateRoute(permissions = ['LOAN_CREATE']) {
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
          <MemoryRouter initialEntries={['/muon-tra/muon']}>
            <Routes>
              <Route
                path="/muon-tra/muon"
                element={
                  <ProtectedRoute permission="LOAN_CREATE">
                    <LoanCreatePage />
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

const ELIGIBLE_RESPONSE = {
  reader: {
    id: 12,
    cardNumber: 'DG000012',
    fullName: 'Nguyễn An',
    type: 'STUDENT',
    cardExpiryDate: '2027-12-23',
    status: 'ACTIVE',
  },
  openLoanCount: 2,
  maxBooks: 5,
  unpaidFineCount: 0,
  eligible: true,
  reasons: [],
};

const INELIGIBLE_RESPONSE = {
  reader: {
    id: 15,
    cardNumber: 'DG000015',
    fullName: 'Trần Bình',
    type: 'LECTURER',
    cardExpiryDate: '2025-06-30',
    status: 'LOCKED',
  },
  openLoanCount: 10,
  maxBooks: 10,
  unpaidFineCount: 2,
  eligible: false,
  reasons: [
    { code: 'CARD_LOCKED', message: 'Thẻ đã bị khóa' },
    { code: 'CARD_EXPIRED', message: 'Thẻ đã hết hạn' },
    { code: 'UNPAID_FINE', message: 'Còn khoản phạt chưa đóng' },
    { code: 'HAS_OVERDUE_LOAN', message: 'Đang giữ sách quá hạn' },
    { code: 'MAX_BOOKS_REACHED', message: 'Đã đạt hoặc sẽ vượt số sách tối đa' },
  ],
};

const CREATED_LOAN_RESPONSE = {
  id: 501,
  reader: {
    id: 12,
    cardNumber: 'DG000012',
    fullName: 'Nguyễn An',
  },
  borrowedDate: '2027-01-01',
  createdBy: 'thuthu01',
  status: 'OPEN',
  overdue: false,
  items: [
    {
      id: 1,
      book: { id: 10, title: 'Clean Code', coverUrl: null },
      barcode: 'BC001',
      borrowedDate: '2027-01-01',
      dueDate: '2027-01-15',
      renewalCount: 0,
      returnedAt: null,
      returnCondition: null,
      overdueDays: 0,
    },
    {
      id: 2,
      book: { id: 11, title: 'Lập trình Java', coverUrl: null },
      barcode: 'BC002',
      borrowedDate: '2027-01-01',
      dueDate: '2027-01-20',
      renewalCount: 0,
      returnedAt: null,
      returnCondition: null,
      overdueDays: 0,
    },
  ],
};

async function openStepTwo(user, cardText = 'DG000012') {
  const cardInput = screen.getByLabelText('Mã thẻ');
  await user.type(cardInput, `${cardText}{Enter}`);
  const barcodeInput = await screen.findByLabelText('Mã vạch bản sao');
  return { cardInput, barcodeInput };
}

function getTableBodyRows() {
  // Chỉ lấy dòng của Table; Descriptions thông tin độc giả cũng là một <table>.
  return Array.from(document.querySelectorAll('tbody tr.ant-table-row'));
}

describe('LoanCreatePage (FR-25, SCR-10 bước 1)', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    setForbiddenMutationHandler(null);
    vi.restoreAllMocks();
  });

  // FR-25, FR-05, SCR-10: thiếu quyền LOAN_CREATE phải thấy trang 403 và không gọi API; API trả 403 cũng hiển thị trang 403.
  it('chặn người thiếu quyền LOAN_CREATE bằng 403 và hiện 403 khi API từ chối', async () => {
    const user = userEvent.setup({ delay: null });
    const forbiddenError = { status: 403, code: 'FORBIDDEN', message: 'Thiếu quyền lập phiếu' };
    const fetchMock = vi.fn().mockResolvedValue(createJsonResponse(forbiddenError, 403));
    globalThis.fetch = fetchMock;

    const { unmount } = renderLoanCreateRoute(['READER_VIEW']);
    expect(screen.getByText('403')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    unmount();

    renderLoanCreateRoute(['LOAN_CREATE']);
    await user.type(screen.getByLabelText('Mã thẻ'), 'DG000012');
    await user.click(screen.getByRole('button', { name: /Kiểm tra/i }));

    await waitFor(() => {
      expect(screen.getByText('403')).toBeInTheDocument();
    });
  });

  // FR-25, SCR-10: mở trang tự focus ô Mã thẻ, bỏ qua mã trống, chặn gửi hai lần khi đang tải; độc giả đủ điều kiện hiện đủ thông tin, mở bước 2 và chuyển focus sang ô mã vạch.
  it('hiện thông tin độc giả đủ điều kiện, mở bước 2 và focus sang ô mã vạch', async () => {
    const user = userEvent.setup({ delay: null });
    let resolveEligibility;
    const fetchMock = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveEligibility = resolve;
        }),
    );
    globalThis.fetch = fetchMock;

    renderLoanCreateRoute(['LOAN_CREATE']);

    const cardInput = screen.getByLabelText('Mã thẻ');
    const checkButton = screen.getByRole('button', { name: /Kiểm tra/i });
    expect(cardInput).toHaveFocus();

    await user.click(checkButton);
    await user.type(cardInput, '   {Enter}');
    expect(fetchMock).not.toHaveBeenCalled();

    await user.clear(cardInput);
    await user.type(cardInput, '  DG000012  {Enter}');

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    const calledUrl = new URL(fetchMock.mock.calls[0][0], 'http://localhost');
    expect(calledUrl.pathname).toBe('/api/loans/eligibility');
    expect(calledUrl.searchParams.get('cardNumber')).toBe('DG000012');
    expect(checkButton).toBeDisabled();

    await user.type(cardInput, '{Enter}');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    resolveEligibility(createJsonResponse(ELIGIBLE_RESPONSE));

    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });

    expect(screen.getByText('DG000012')).toBeInTheDocument();
    expect(screen.getByText('Sinh viên')).toBeInTheDocument();
    expect(screen.getByText('23/12/2027')).toBeInTheDocument();
    expect(screen.getByText('2/5')).toBeInTheDocument();
    expect(screen.getByText('0')).toBeInTheDocument();
    expect(screen.getByText('Đủ điều kiện')).toBeInTheDocument();

    const barcodeInput = screen.getByLabelText('Mã vạch bản sao');
    expect(barcodeInput).toBeInTheDocument();
    expect(barcodeInput).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Lập phiếu' })).toBeDisabled();
  });

  // FR-25, SCR-10: độc giả không đủ điều kiện phải hiện nguyên văn mọi lý do từ server và không mở bước 2; không tự tính lại điều kiện ở frontend.
  it('hiển thị mọi lý do không đủ điều kiện từ server và không mở bước 2', async () => {
    const user = userEvent.setup({ delay: null });
    globalThis.fetch = vi.fn().mockResolvedValue(createJsonResponse(INELIGIBLE_RESPONSE));

    renderLoanCreateRoute(['LOAN_CREATE']);

    await user.type(screen.getByLabelText('Mã thẻ'), 'DG000015');
    await user.click(screen.getByRole('button', { name: /Kiểm tra/i }));

    await waitFor(() => {
      expect(screen.getByText('Trần Bình')).toBeInTheDocument();
    });

    expect(screen.getByText('DG000015')).toBeInTheDocument();
    expect(screen.getByText('Giảng viên')).toBeInTheDocument();
    expect(screen.getByText('30/06/2025')).toBeInTheDocument();
    expect(screen.getByText('10/10')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('Không đủ điều kiện')).toBeInTheDocument();

    expect(screen.getByText('Thẻ đã bị khóa')).toBeInTheDocument();
    expect(screen.getByText('Thẻ đã hết hạn')).toBeInTheDocument();
    expect(screen.getByText('Còn khoản phạt chưa đóng')).toBeInTheDocument();
    expect(screen.getByText('Đang giữ sách quá hạn')).toBeInTheDocument();
    expect(screen.getByText('Đã đạt hoặc sẽ vượt số sách tối đa')).toBeInTheDocument();
    expect(screen.queryByLabelText('Mã vạch bản sao')).not.toBeInTheDocument();
  });

  // FR-25, SCR-10: mã thẻ không tồn tại (404) phải báo "Không tìm thấy thẻ" kèm thông báo server, giữ mã đang nhập và không mở bước 2.
  it('báo không tìm thấy thẻ kèm thông báo server khi 404 và giữ mã đang nhập', async () => {
    const user = userEvent.setup({ delay: null });
    const notFoundError = {
      status: 404,
      code: 'NOT_FOUND',
      message: 'Không tìm thấy độc giả có mã thẻ DG999999',
      errors: [],
    };
    globalThis.fetch = vi.fn().mockResolvedValue(createJsonResponse(notFoundError, 404));

    renderLoanCreateRoute(['LOAN_CREATE']);

    const cardInput = screen.getByLabelText('Mã thẻ');
    await user.type(cardInput, 'DG999999{Enter}');

    await waitFor(() => {
      expect(screen.getByText('Không tìm thấy thẻ')).toBeInTheDocument();
    });
    expect(screen.getByText('Không tìm thấy độc giả có mã thẻ DG999999')).toBeInTheDocument();
    expect(cardInput).toHaveValue('DG999999');
    expect(screen.queryByLabelText('Mã vạch bản sao')).not.toBeInTheDocument();
  });

  // FR-25, NFR-09, SCR-10: lỗi hệ thống khi kiểm tra phải hiện ApiErrorState có nút Thử lại, giữ nguyên mã đang nhập và cho phép thử lại.
  it('hiện trạng thái lỗi kèm nút Thử lại khi lỗi khác và giữ mã đang nhập', async () => {
    const user = userEvent.setup({ delay: null });
    const serverError = {
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'Hệ thống tạm thời gặp sự cố',
      errors: [],
    };
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(createJsonResponse(serverError, 500))
      .mockResolvedValueOnce(createJsonResponse(ELIGIBLE_RESPONSE));

    renderLoanCreateRoute(['LOAN_CREATE']);

    const cardInput = screen.getByLabelText('Mã thẻ');
    await user.type(cardInput, 'DG000012');
    await user.click(screen.getByRole('button', { name: /Kiểm tra/i }));

    await waitFor(() => {
      expect(screen.getByText('Không kiểm tra được điều kiện mượn')).toBeInTheDocument();
    });
    expect(screen.getByText('Hệ thống tạm thời gặp sự cố')).toBeInTheDocument();
    expect(cardInput).toHaveValue('DG000012');

    await user.click(screen.getByRole('button', { name: 'Thử lại' }));

    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });
    expect(screen.getByLabelText('Mã vạch bản sao')).toHaveFocus();
  });

  // FR-25, SCR-10: sửa ô mã thẻ sau khi đã kiểm tra phải xóa kết quả cũ và ẩn bước 2 để tránh lập phiếu nhầm cho độc giả trước.
  it('xóa kết quả cũ và ẩn bước 2 ngay khi người dùng sửa mã thẻ', async () => {
    const user = userEvent.setup({ delay: null });
    globalThis.fetch = vi.fn().mockResolvedValue(createJsonResponse(ELIGIBLE_RESPONSE));

    renderLoanCreateRoute(['LOAN_CREATE']);

    const cardInput = screen.getByLabelText('Mã thẻ');
    await user.type(cardInput, 'DG000012{Enter}');

    await waitFor(() => {
      expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    });
    expect(screen.getByLabelText('Mã vạch bản sao')).toBeInTheDocument();

    await user.type(cardInput, '9');

    expect(screen.queryByText('Nguyễn An')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Mã vạch bản sao')).not.toBeInTheDocument();
  });

  // FR-25, SCR-10: phản hồi cũ về muộn sau khi đã kiểm tra mã khác hoặc đã sửa mã phải bị bỏ qua, không hiện lại hay ghi đè.
  it('bỏ qua phản hồi cũ về muộn khi đã kiểm tra mã khác hoặc đã sửa ô mã thẻ', async () => {
    const user = userEvent.setup({ delay: null });
    let resolveFirst;
    let resolveSecond;
    let resolveThird;

    globalThis.fetch = vi.fn((url) => {
      const parsed = new URL(url, 'http://localhost');
      const code = parsed.searchParams.get('cardNumber');
      if (code === 'DG000012') {
        return new Promise((resolve) => {
          resolveFirst = resolve;
        });
      }
      if (code === 'DG000015') {
        return new Promise((resolve) => {
          resolveSecond = resolve;
        });
      }
      return new Promise((resolve) => {
        resolveThird = resolve;
      });
    });

    renderLoanCreateRoute(['LOAN_CREATE']);

    const cardInput = screen.getByLabelText('Mã thẻ');
    await user.type(cardInput, 'DG000012{Enter}');
    await waitFor(() => {
      expect(resolveFirst).toBeTypeOf('function');
    });

    await user.clear(cardInput);
    await user.type(cardInput, 'DG000015{Enter}');
    await waitFor(() => {
      expect(resolveSecond).toBeTypeOf('function');
    });

    resolveSecond(createJsonResponse(INELIGIBLE_RESPONSE));
    await waitFor(() => {
      expect(screen.getByText('Trần Bình')).toBeInTheDocument();
    });

    resolveFirst(createJsonResponse(ELIGIBLE_RESPONSE));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(screen.getByText('Trần Bình')).toBeInTheDocument();
    expect(screen.queryByText('Nguyễn An')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Mã vạch bản sao')).not.toBeInTheDocument();

    await user.clear(cardInput);
    await user.type(cardInput, 'DG000099{Enter}');
    await waitFor(() => {
      expect(resolveThird).toBeTypeOf('function');
    });

    await user.type(cardInput, '0');
    resolveThird(createJsonResponse(ELIGIBLE_RESPONSE));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(screen.queryByText('Nguyễn An')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Mã vạch bản sao')).not.toBeInTheDocument();
  });
});

describe('LoanCreatePage (FR-26, SCR-10 bước 2)', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    setForbiddenMutationHandler(null);
    vi.restoreAllMocks();
  });

  // FR-26, SCR-10: quét liên tiếp thêm dòng theo đúng thứ tự STT, bỏ mã trống, xóa trắng ô và giữ focus; mã trùng khác hoa thường cảnh báo ngay không thêm và không mở hộp thoại.
  it('quét liên tiếp giữ focus và cảnh báo khi trùng mã khác hoa thường', async () => {
    const user = userEvent.setup({ delay: null });
    globalThis.fetch = vi.fn().mockResolvedValue(createJsonResponse(ELIGIBLE_RESPONSE));

    renderLoanCreateRoute(['LOAN_CREATE']);
    const { barcodeInput } = await openStepTwo(user);

    await user.type(barcodeInput, '   {Enter}');
    expect(barcodeInput).toHaveValue('');
    expect(barcodeInput).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Lập phiếu' })).toBeDisabled();

    await user.type(barcodeInput, '  BC001  {Enter}');
    expect(barcodeInput).toHaveValue('');
    expect(barcodeInput).toHaveFocus();

    await user.type(barcodeInput, 'BC002{Enter}');
    expect(barcodeInput).toHaveValue('');
    expect(barcodeInput).toHaveFocus();

    const rows = getTableBodyRows();
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText('1')).toBeInTheDocument();
    expect(within(rows[0]).getByText('BC001')).toBeInTheDocument();
    expect(within(rows[1]).getByText('2')).toBeInTheDocument();
    expect(within(rows[1]).getByText('BC002')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lập phiếu' })).toBeEnabled();

    await user.type(barcodeInput, 'bc001{Enter}');
    expect(await screen.findByText('Mã bc001 đã có trong danh sách')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(getTableBodyRows()).toHaveLength(2);
    expect(barcodeInput).toHaveValue('');
    expect(barcodeInput).toHaveFocus();
  });

  // FR-26, SCR-10: không cho thêm sách vượt số cuốn còn được mượn (maxBooks - openLoanCount) để thủ thư biết ngay tại quầy.
  it('cảnh báo và không thêm khi vượt số sách còn được mượn', async () => {
    const user = userEvent.setup({ delay: null });
    globalThis.fetch = vi.fn().mockResolvedValue(
      createJsonResponse({
        ...ELIGIBLE_RESPONSE,
        openLoanCount: 3,
        maxBooks: 5,
      }),
    );

    renderLoanCreateRoute(['LOAN_CREATE']);
    const { barcodeInput } = await openStepTwo(user);

    await user.type(barcodeInput, 'BC001{Enter}');
    await user.type(barcodeInput, 'BC002{Enter}');
    await user.type(barcodeInput, 'BC003{Enter}');

    expect(
      await screen.findByText('Vượt số cuốn còn được mượn (tối đa 2 cuốn)'),
    ).toBeInTheDocument();
    expect(screen.queryByText('BC003')).not.toBeInTheDocument();
    expect(getTableBodyRows()).toHaveLength(2);
    expect(barcodeInput).toHaveValue('');
    expect(barcodeInput).toHaveFocus();
  });

  // FR-26, SCR-10: xóa dòng khỏi danh sách phải đưa focus lại ô quét, cập nhật STT và cho phép quét lại mã vừa xóa.
  it('xóa dòng đưa focus về ô quét và cho phép quét lại mã đã xóa', async () => {
    const user = userEvent.setup({ delay: null });
    globalThis.fetch = vi.fn().mockResolvedValue(createJsonResponse(ELIGIBLE_RESPONSE));

    renderLoanCreateRoute(['LOAN_CREATE']);
    const { barcodeInput } = await openStepTwo(user);

    await user.type(barcodeInput, 'BC001{Enter}');
    await user.type(barcodeInput, 'BC002{Enter}');

    await user.click(screen.getByRole('button', { name: 'Xóa mã vạch BC001' }));

    expect(screen.queryByText('BC001')).not.toBeInTheDocument();
    expect(barcodeInput).toHaveFocus();
    const rowsAfterDelete = getTableBodyRows();
    expect(rowsAfterDelete).toHaveLength(1);
    expect(within(rowsAfterDelete[0]).getByText('1')).toBeInTheDocument();
    expect(within(rowsAfterDelete[0]).getByText('BC002')).toBeInTheDocument();

    await user.type(barcodeInput, 'BC001{Enter}');
    const rowsAfterRescan = getTableBodyRows();
    expect(rowsAfterRescan).toHaveLength(2);
    expect(within(rowsAfterRescan[1]).getByText('BC001')).toBeInTheDocument();
  });

  // FR-26, SCR-10: lỗi barcodes[i] phải hiển thị ở đúng dòng thứ i, giữ nguyên danh sách, không nhảy sang dòng khác khi xóa dòng trên, và hiện mọi lỗi không gắn vào dòng.
  it('gắn lỗi barcodes[i] đúng dòng, giữ danh sách và không nhảy lỗi', async () => {
    const user = userEvent.setup({ delay: null });
    const rowErrorText = 'Bản sao BC002 đang được mượn';
    const copyError = {
      status: 400,
      code: 'COPY_NOT_AVAILABLE',
      message: 'Một số bản sao không sẵn sàng để mượn',
      errors: [
        {
          field: 'barcodes[1]',
          code: 'COPY_NOT_AVAILABLE',
          message: rowErrorText,
        },
        {
          field: 'cardNumber',
          code: 'VALIDATION_ERROR',
          message: 'Vui lòng kiểm tra lại thông tin thẻ',
        },
      ],
    };

    globalThis.fetch = vi.fn((url, options = {}) => {
      if (options.method === 'POST' && url === '/api/loans') {
        return Promise.resolve(createJsonResponse(copyError, 400));
      }
      return Promise.resolve(createJsonResponse(ELIGIBLE_RESPONSE));
    });

    renderLoanCreateRoute(['LOAN_CREATE']);
    const { barcodeInput } = await openStepTwo(user);

    await user.type(barcodeInput, 'BC001{Enter}');
    await user.type(barcodeInput, 'BC002{Enter}');
    await user.type(barcodeInput, 'BC003{Enter}');

    await user.click(screen.getByRole('button', { name: 'Lập phiếu' }));

    await waitFor(() => {
      expect(screen.getByText('Không lập được phiếu mượn')).toBeInTheDocument();
    });
    expect(screen.getByText('Một số bản sao không sẵn sàng để mượn')).toBeInTheDocument();
    expect(screen.getByText('Vui lòng kiểm tra lại thông tin thẻ')).toBeInTheDocument();
    expect(barcodeInput).toHaveFocus();

    const rowsBeforeDelete = getTableBodyRows();
    expect(rowsBeforeDelete).toHaveLength(3);
    expect(within(rowsBeforeDelete[0]).queryByText(rowErrorText)).toBeNull();
    expect(within(rowsBeforeDelete[1]).getByText(rowErrorText)).toBeInTheDocument();
    expect(within(rowsBeforeDelete[2]).queryByText(rowErrorText)).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Xóa mã vạch BC001' }));

    const rowsAfterDelete = getTableBodyRows();
    expect(rowsAfterDelete).toHaveLength(2);
    expect(within(rowsAfterDelete[0]).getByText('BC002')).toBeInTheDocument();
    expect(within(rowsAfterDelete[0]).getByText(rowErrorText)).toBeInTheDocument();
    expect(within(rowsAfterDelete[1]).getByText('BC003')).toBeInTheDocument();
    expect(within(rowsAfterDelete[1]).queryByText(rowErrorText)).toBeNull();
  });

  // FR-26, FR-04, SCR-10: lỗi BORROW_NOT_ALLOWED phải hiện mọi lý do và giữ danh sách; 403 khi lập phiếu chỉ báo qua thông báo chung, không báo hai lần và không thay cả trang.
  it('hiện mọi lý do BORROW_NOT_ALLOWED và không báo trùng khi POST trả 403', async () => {
    const user = userEvent.setup({ delay: null });
    const borrowNotAllowedError = {
      status: 400,
      code: 'BORROW_NOT_ALLOWED',
      message: 'Độc giả không đủ điều kiện mượn',
      errors: [
        { field: null, code: 'CARD_EXPIRED', message: 'Thẻ đã hết hạn' },
        { field: null, code: 'UNPAID_FINE', message: 'Còn khoản phạt chưa đóng' },
      ],
    };
    const forbiddenError = {
      status: 403,
      code: 'FORBIDDEN',
      message: 'Bạn không có quyền lập phiếu mượn.',
      errors: [],
    };

    let postCount = 0;
    globalThis.fetch = vi.fn((url, options = {}) => {
      if (options.method === 'POST' && url === '/api/loans') {
        postCount += 1;
        if (postCount === 1) {
          return Promise.resolve(createJsonResponse(borrowNotAllowedError, 400));
        }
        return Promise.resolve(createJsonResponse(forbiddenError, 403));
      }
      return Promise.resolve(createJsonResponse(ELIGIBLE_RESPONSE));
    });

    renderLoanCreateRoute(['LOAN_CREATE']);
    const { barcodeInput } = await openStepTwo(user);

    await user.type(barcodeInput, 'BC001{Enter}');
    await user.click(screen.getByRole('button', { name: 'Lập phiếu' }));

    await waitFor(() => {
      expect(screen.getByText('Không lập được phiếu mượn')).toBeInTheDocument();
    });
    expect(screen.getByText('Độc giả không đủ điều kiện mượn')).toBeInTheDocument();
    expect(screen.getByText('Thẻ đã hết hạn')).toBeInTheDocument();
    expect(screen.getByText('Còn khoản phạt chưa đóng')).toBeInTheDocument();
    expect(getTableBodyRows()).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Lập phiếu' }));

    await waitFor(() => {
      expect(screen.getAllByText('Bạn không có quyền lập phiếu mượn.')).toHaveLength(1);
    });
    expect(screen.queryByText('403')).not.toBeInTheDocument();
    expect(screen.queryByText('Không lập được phiếu mượn')).not.toBeInTheDocument();
    expect(getTableBodyRows()).toHaveLength(1);
  });

  // FR-26, SCR-10: bấm Lập phiếu hai lần chỉ gửi một yêu cầu đúng thứ tự barcodes và khóa toàn bộ thao tác trong lúc đang gửi để không làm mất kết quả phiếu.
  it('chặn gửi hai lần và khóa mọi thao tác trong lúc đang lập phiếu', async () => {
    const user = userEvent.setup({ delay: null });
    let resolveCreate;
    const postCalls = [];

    globalThis.fetch = vi.fn((url, options = {}) => {
      if (options.method === 'POST' && url === '/api/loans') {
        postCalls.push(JSON.parse(options.body));
        return new Promise((resolve) => {
          resolveCreate = resolve;
        });
      }
      return Promise.resolve(createJsonResponse(ELIGIBLE_RESPONSE));
    });

    renderLoanCreateRoute(['LOAN_CREATE']);
    const { cardInput, barcodeInput } = await openStepTwo(user, '  DG000012  ');

    await user.type(barcodeInput, 'BC001{Enter}');
    await user.type(barcodeInput, 'BC002{Enter}');

    const submitButton = screen.getByRole('button', { name: 'Lập phiếu' });
    await user.click(submitButton);
    await user.click(submitButton);

    await waitFor(() => {
      expect(postCalls).toHaveLength(1);
    });
    expect(postCalls[0]).toEqual({
      cardNumber: 'DG000012',
      barcodes: ['BC001', 'BC002'],
    });

    expect(cardInput).toBeDisabled();
    expect(screen.getByRole('button', { name: /Kiểm tra/i })).toBeDisabled();
    expect(barcodeInput).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Xóa mã vạch BC001' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Làm lại' })).toBeDisabled();
    expect(submitButton).toBeDisabled();

    resolveCreate(createJsonResponse(CREATED_LOAN_RESPONSE, 201));

    await waitFor(() => {
      expect(screen.getByText('Lập phiếu mượn thành công')).toBeInTheDocument();
    });
  });

  // FR-26, SCR-10: lập phiếu thành công thay hai bước bằng bảng tên sách, mã bản sao, hạn trả từ server; bấm Phiếu mới xóa hết và focus về ô Mã thẻ.
  it('hiện kết quả lập phiếu thành công và bấm Phiếu mới xóa hết', async () => {
    const user = userEvent.setup({ delay: null });
    globalThis.fetch = vi.fn((url, options = {}) => {
      if (options.method === 'POST' && url === '/api/loans') {
        return Promise.resolve(createJsonResponse(CREATED_LOAN_RESPONSE, 201));
      }
      return Promise.resolve(createJsonResponse(ELIGIBLE_RESPONSE));
    });

    renderLoanCreateRoute(['LOAN_CREATE']);
    const { barcodeInput } = await openStepTwo(user);

    await user.type(barcodeInput, 'BC001{Enter}');
    await user.type(barcodeInput, 'BC002{Enter}');
    await user.click(screen.getByRole('button', { name: 'Lập phiếu' }));

    await waitFor(() => {
      expect(screen.getByText('Lập phiếu mượn thành công')).toBeInTheDocument();
    });

    expect(screen.queryByLabelText('Mã thẻ')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Mã vạch bản sao')).not.toBeInTheDocument();
    expect(screen.getByText('Clean Code')).toBeInTheDocument();
    expect(screen.getByText('BC001')).toBeInTheDocument();
    expect(screen.getByText('15/01/2027')).toBeInTheDocument();
    expect(screen.getByText('Lập trình Java')).toBeInTheDocument();
    expect(screen.getByText('BC002')).toBeInTheDocument();
    expect(screen.getByText('20/01/2027')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Phiếu mới' }));

    const nextCardInput = screen.getByLabelText('Mã thẻ');
    expect(nextCardInput).toHaveValue('');
    expect(nextCardInput).toHaveFocus();
    expect(screen.queryByText('Lập phiếu mượn thành công')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Mã vạch bản sao')).not.toBeInTheDocument();
  });

  // FR-26, SCR-10: nút Làm lại xóa phiếu đang lập (mã thẻ, kết quả kiểm tra, danh sách) và focus ô mã thẻ; sửa mã thẻ cũng xóa danh sách quét cũ.
  it('xóa phiếu đang lập khi bấm Làm lại và xóa danh sách cũ khi sửa mã thẻ', async () => {
    const user = userEvent.setup({ delay: null });
    globalThis.fetch = vi.fn().mockResolvedValue(createJsonResponse(ELIGIBLE_RESPONSE));

    renderLoanCreateRoute(['LOAN_CREATE']);
    const { cardInput, barcodeInput } = await openStepTwo(user);

    await user.type(barcodeInput, 'BC001{Enter}');
    expect(getTableBodyRows()).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Làm lại' }));

    expect(cardInput).toHaveValue('');
    expect(cardInput).toHaveFocus();
    expect(screen.queryByText('Nguyễn An')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Mã vạch bản sao')).not.toBeInTheDocument();

    const reopened = await openStepTwo(user);
    expect(screen.queryByText('BC001')).not.toBeInTheDocument();
    await user.type(reopened.barcodeInput, 'BC002{Enter}');
    expect(getTableBodyRows()).toHaveLength(1);

    await user.type(reopened.cardInput, '9');
    expect(screen.queryByLabelText('Mã vạch bản sao')).not.toBeInTheDocument();

    await user.clear(reopened.cardInput);
    await openStepTwo(user);
    expect(screen.queryByText('BC002')).not.toBeInTheDocument();
  });
});
