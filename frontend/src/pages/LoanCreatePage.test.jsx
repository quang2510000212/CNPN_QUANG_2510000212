import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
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

describe('LoanCreatePage (FR-25, SCR-10 bước 1)', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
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
    expect(screen.queryByRole('button', { name: /Lập phiếu/i })).not.toBeInTheDocument();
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
