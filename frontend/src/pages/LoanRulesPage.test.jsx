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
import { LoanRulesPage } from './LoanRulesPage';

function createJsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => JSON.stringify(data),
  };
}

function renderLoanRulesRoute(permissions = ['ROLE_MANAGE']) {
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
              username: 'admin01',
              email: 'admin01@example.com',
              fullName: 'Quản trị viên',
              roles: ['ADMIN'],
              permissions,
              reader: null,
            },
            user: {
              id: 'u-1',
              username: 'admin01',
              email: 'admin01@example.com',
              fullName: 'Quản trị viên',
              roles: ['ADMIN'],
            },
          }}
        >
          <MemoryRouter initialEntries={['/quan-tri/quy-dinh-muon']}>
            <Routes>
              <Route
                path="/quan-tri/quy-dinh-muon"
                element={
                  <ProtectedRoute permission="ROLE_MANAGE">
                    <LoanRulesPage />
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

const DEFAULT_RULES = {
  loanDays: 14,
  maxBooksStudent: 5,
  maxBooksLecturer: 10,
  finePerDay: 5000,
  damageFineRate: 0.5,
  lostFineRate: 1,
  holdDays: 3,
  maxRenewals: 1,
};

function getFormItemForLabel(label) {
  const input = screen.getByLabelText(label);
  return { input, formItem: input.closest('.ant-form-item') };
}

describe('LoanRulesPage (FR-24, SCR-17)', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    setForbiddenMutationHandler(null);
    vi.restoreAllMocks();
  });

  // FR-24, FR-05, SCR-17: chỉ người có quyền ROLE_MANAGE mới được cấu hình quy định mượn; mở màn hình phải điền đúng 8 giá trị tải về và hiện tỷ lệ bằng dấu phẩy.
  it('chặn người thiếu quyền ROLE_MANAGE bằng 403 và điền đúng 8 giá trị tải về cho người có quyền', async () => {
    const fetchMock = vi.fn().mockResolvedValue(createJsonResponse(DEFAULT_RULES));
    globalThis.fetch = fetchMock;

    const { unmount } = renderLoanRulesRoute(['LOAN_CREATE']);
    expect(screen.getByText('403')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    unmount();

    renderLoanRulesRoute(['ROLE_MANAGE']);

    await waitFor(() => {
      expect(screen.getByLabelText('Số ngày mượn')).toHaveValue('14');
    });

    expect(screen.getByRole('heading', { name: 'Quy định mượn' })).toBeInTheDocument();
    expect(screen.getByLabelText('Số sách tối đa của sinh viên')).toHaveValue('5');
    expect(screen.getByLabelText('Số sách tối đa của giảng viên')).toHaveValue('10');
    expect(screen.getByLabelText('Phạt mỗi ngày trễ (đ)')).toHaveValue('5000');
    expect(screen.getByLabelText('Tỷ lệ phạt hư hỏng')).toHaveValue('0,5');
    expect(screen.getByLabelText('Tỷ lệ phạt mất')).toHaveValue('1');
    expect(screen.getByLabelText('Số ngày giữ sách đặt trước')).toHaveValue('3');
    expect(screen.getByLabelText('Số lần gia hạn tối đa')).toHaveValue('1');
    expect(screen.getByRole('button', { name: 'Lưu quy định' })).toBeEnabled();
  });

  // FR-24, SCR-17: giới hạn biên của 6 trường số nguyên phải khớp server để không lưu cấu hình phi lý; vượt biên phải báo đúng lỗi dưới trường, giữ nguyên giá trị sau khi rời ô và không gọi PUT.
  it('kiểm tra giới hạn biên và bắt buộc cho từng trường số nguyên, giữ nguyên chuỗi gõ sau khi rời ô và không gọi PUT', async () => {
    const user = userEvent.setup({ delay: null });
    const fetchMock = vi.fn().mockResolvedValue(createJsonResponse(DEFAULT_RULES));
    globalThis.fetch = fetchMock;

    renderLoanRulesRoute(['ROLE_MANAGE']);

    await waitFor(() => {
      expect(screen.getByLabelText('Số ngày mượn')).toHaveValue('14');
    });

    const saveButton = screen.getByRole('button', { name: 'Lưu quy định' });
    const boundaryCases = [
      {
        label: 'Số ngày mượn',
        validValue: '14',
        cases: [
          { inputValue: '', message: 'Số ngày mượn là bắt buộc' },
          { inputValue: '0', message: 'Số ngày mượn từ 1 đến 365' },
          { inputValue: '366', message: 'Số ngày mượn từ 1 đến 365' },
        ],
      },
      {
        label: 'Số sách tối đa của sinh viên',
        validValue: '5',
        cases: [
          { inputValue: '', message: 'Số sách tối đa của sinh viên là bắt buộc' },
          { inputValue: '0', message: 'Số sách tối đa từ 1 đến 100' },
          { inputValue: '101', message: 'Số sách tối đa từ 1 đến 100' },
        ],
      },
      {
        label: 'Số sách tối đa của giảng viên',
        validValue: '10',
        cases: [
          { inputValue: '', message: 'Số sách tối đa của giảng viên là bắt buộc' },
          { inputValue: '0', message: 'Số sách tối đa từ 1 đến 100' },
          { inputValue: '101', message: 'Số sách tối đa từ 1 đến 100' },
        ],
      },
      {
        label: 'Phạt mỗi ngày trễ (đ)',
        validValue: '5000',
        cases: [
          { inputValue: '', message: 'Mức phạt mỗi ngày là bắt buộc' },
          { inputValue: '-1', message: 'Mức phạt mỗi ngày từ 0 đến 1.000.000' },
          { inputValue: '1000001', message: 'Mức phạt mỗi ngày từ 0 đến 1.000.000' },
        ],
      },
      {
        label: 'Số ngày giữ sách đặt trước',
        validValue: '3',
        cases: [
          { inputValue: '', message: 'Số ngày giữ sách là bắt buộc' },
          { inputValue: '0', message: 'Số ngày giữ sách từ 1 đến 30' },
          { inputValue: '31', message: 'Số ngày giữ sách từ 1 đến 30' },
        ],
      },
      {
        label: 'Số lần gia hạn tối đa',
        validValue: '1',
        cases: [
          { inputValue: '', message: 'Số lần gia hạn là bắt buộc' },
          { inputValue: '-1', message: 'Số lần gia hạn từ 0 đến 100' },
          { inputValue: '101', message: 'Số lần gia hạn từ 0 đến 100' },
        ],
      },
    ];

    for (const fieldCase of boundaryCases) {
      const { input, formItem } = getFormItemForLabel(fieldCase.label);

      for (const testCase of fieldCase.cases) {
        await user.clear(input);
        if (testCase.inputValue !== '') {
          await user.type(input, testCase.inputValue);
        }
        await user.tab();
        await user.click(saveButton);

        await waitFor(() => {
          expect(within(formItem).getByText(testCase.message)).toBeInTheDocument();
        });
        expect(input).toHaveValue(testCase.inputValue);
      }

      await user.clear(input);
      await user.type(input, fieldCase.validValue);
    }

    const putCalls = fetchMock.mock.calls.filter(([, opts]) => opts?.method === 'PUT');
    expect(putCalls).toHaveLength(0);
  });

  // FR-24, SCR-17: không tự làm tròn, kẹp hay đổi ngầm chuỗi nhập; trường số nguyên từ chối dấu chấm/phẩy/số âm/ký hiệu khoa học/chữ, hai tỷ lệ chặn ngoài [0, 100] và quá 3 chữ số thập phân.
  it('từ chối định dạng sai ở trường số nguyên và kiểm tra biên, số chữ số thập phân của hai tỷ lệ mà không sửa ngầm giá trị', async () => {
    const user = userEvent.setup({ delay: null });
    const fetchMock = vi.fn().mockResolvedValue(createJsonResponse(DEFAULT_RULES));
    globalThis.fetch = fetchMock;

    renderLoanRulesRoute(['ROLE_MANAGE']);

    await waitFor(() => {
      expect(screen.getByLabelText('Phạt mỗi ngày trễ (đ)')).toHaveValue('5000');
    });

    const saveButton = screen.getByRole('button', { name: 'Lưu quy định' });
    const { input: fineInput, formItem: fineItem } = getFormItemForLabel('Phạt mỗi ngày trễ (đ)');

    for (const badValue of ['5.000', '1,5', '1e3', 'abc']) {
      await user.clear(fineInput);
      await user.type(fineInput, badValue);
      await user.tab();
      await user.click(saveButton);

      await waitFor(() => {
        expect(
          within(fineItem).getByText('Mức phạt mỗi ngày phải là số nguyên'),
        ).toBeInTheDocument();
      });
      expect(fineInput).toHaveValue(badValue);
    }

    await user.clear(fineInput);
    await user.type(fineInput, '5000');

    const rateFields = [
      {
        label: 'Tỷ lệ phạt hư hỏng',
        validValue: '0,5',
        cases: [
          { inputValue: '', message: 'Tỷ lệ phạt hỏng là bắt buộc' },
          { inputValue: '-0,5', message: 'Tỷ lệ phạt hỏng từ 0 đến 100' },
          { inputValue: '100,001', message: 'Tỷ lệ phạt hỏng từ 0 đến 100' },
          { inputValue: '0,1234', message: 'Tỷ lệ tối đa 3 chữ số thập phân' },
        ],
      },
      {
        label: 'Tỷ lệ phạt mất',
        validValue: '1',
        cases: [
          { inputValue: '', message: 'Tỷ lệ phạt mất là bắt buộc' },
          { inputValue: '-1', message: 'Tỷ lệ phạt mất từ 0 đến 100' },
          { inputValue: '101', message: 'Tỷ lệ phạt mất từ 0 đến 100' },
          { inputValue: '1.2345', message: 'Tỷ lệ tối đa 3 chữ số thập phân' },
        ],
      },
    ];

    for (const rateField of rateFields) {
      const { input, formItem } = getFormItemForLabel(rateField.label);

      for (const testCase of rateField.cases) {
        await user.clear(input);
        if (testCase.inputValue !== '') {
          await user.type(input, testCase.inputValue);
        }
        await user.tab();
        await user.click(saveButton);

        await waitFor(() => {
          expect(within(formItem).getByText(testCase.message)).toBeInTheDocument();
        });
        expect(input).toHaveValue(testCase.inputValue);
      }

      await user.clear(input);
      await user.type(input, rateField.validValue);
    }

    const putCalls = fetchMock.mock.calls.filter(([, opts]) => opts?.method === 'PUT');
    expect(putCalls).toHaveLength(0);
  });

  // FR-24, SCR-17: PUT phải gửi đủ cả 8 trường dạng số (chấp nhận dấu phẩy như 0,125), báo Đã lưu quy định mượn và đồng bộ form theo dữ liệu server trả về.
  it('gửi PUT đủ 8 trường kiểu số với tỷ lệ dấu phẩy, báo lưu thành công và cập nhật theo phản hồi server', async () => {
    const user = userEvent.setup({ delay: null });
    const serverReturned = {
      loanDays: 21,
      maxBooksStudent: 6,
      maxBooksLecturer: 12,
      finePerDay: 0,
      damageFineRate: 0.125,
      lostFineRate: 1.5,
      holdDays: 5,
      maxRenewals: 0,
    };

    const fetchMock = vi.fn((url, options = {}) => {
      if (options.method === 'PUT' && url === '/api/loan-rules') {
        return Promise.resolve(createJsonResponse(serverReturned));
      }
      return Promise.resolve(createJsonResponse(DEFAULT_RULES));
    });
    globalThis.fetch = fetchMock;

    renderLoanRulesRoute(['ROLE_MANAGE']);

    await waitFor(() => {
      expect(screen.getByLabelText('Số ngày mượn')).toHaveValue('14');
    });

    const edits = [
      ['Số ngày mượn', '21'],
      ['Số sách tối đa của sinh viên', '6'],
      ['Số sách tối đa của giảng viên', '12'],
      ['Phạt mỗi ngày trễ (đ)', '0'],
      ['Tỷ lệ phạt hư hỏng', '0,125'],
      ['Tỷ lệ phạt mất', '1.5'],
      ['Số ngày giữ sách đặt trước', '5'],
      ['Số lần gia hạn tối đa', '0'],
    ];

    for (const [label, nextValue] of edits) {
      const input = screen.getByLabelText(label);
      await user.clear(input);
      await user.type(input, nextValue);
    }

    await user.click(screen.getByRole('button', { name: 'Lưu quy định' }));

    await waitFor(() => {
      expect(screen.getByText('Đã lưu quy định mượn')).toBeInTheDocument();
    });

    const putCall = fetchMock.mock.calls.find(
      ([url, opts]) => url === '/api/loan-rules' && opts?.method === 'PUT',
    );
    expect(putCall).toBeDefined();
    const sentPayload = JSON.parse(putCall[1].body);
    expect(sentPayload).toEqual({
      loanDays: 21,
      maxBooksStudent: 6,
      maxBooksLecturer: 12,
      finePerDay: 0,
      damageFineRate: 0.125,
      lostFineRate: 1.5,
      holdDays: 5,
      maxRenewals: 0,
    });
    for (const value of Object.values(sentPayload)) {
      expect(typeof value).toBe('number');
    }

    expect(screen.getByLabelText('Tỷ lệ phạt hư hỏng')).toHaveValue('0,125');
    expect(screen.getByLabelText('Tỷ lệ phạt mất')).toHaveValue('1,5');
  });

  // FR-24, SCR-17: lỗi server phải hiện nguyên văn message và mọi phần tử errors (lỗi có field hiện dưới đúng trường), giữ nguyên dữ liệu đang nhập; 403 khi ghi không báo trùng hai lần.
  it('hiển thị lỗi server theo từng trường và lỗi chung, giữ dữ liệu đang nhập và không báo trùng khi 403', async () => {
    const user = userEvent.setup({ delay: null });
    const validationError = {
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Dữ liệu quy định không hợp lệ',
      errors: [
        { field: 'loanDays', code: 'DecimalMax', message: 'Số ngày mượn vượt mức cho phép' },
        { field: 'holdDays', code: 'DecimalMax', message: 'Số ngày giữ sách không hợp lệ' },
        { field: null, code: 'RULE_CONFLICT', message: 'Quy định mượn xung đột chính sách' },
      ],
    };
    const forbiddenError = {
      status: 403,
      code: 'FORBIDDEN',
      message: 'Bạn không có quyền cập nhật quy định mượn.',
      errors: [],
    };

    let putAttempt = 0;
    globalThis.fetch = vi.fn((url, options = {}) => {
      if (options.method === 'PUT' && url === '/api/loan-rules') {
        putAttempt += 1;
        if (putAttempt === 1) {
          return Promise.resolve(createJsonResponse(validationError, 400));
        }
        return Promise.resolve(createJsonResponse(forbiddenError, 403));
      }
      return Promise.resolve(createJsonResponse(DEFAULT_RULES));
    });

    renderLoanRulesRoute(['ROLE_MANAGE']);

    await waitFor(() => {
      expect(screen.getByLabelText('Số ngày mượn')).toHaveValue('14');
    });

    const { input: loanDaysInput, formItem: loanDaysItem } = getFormItemForLabel('Số ngày mượn');
    const { input: holdDaysInput, formItem: holdDaysItem } = getFormItemForLabel(
      'Số ngày giữ sách đặt trước',
    );

    await user.clear(loanDaysInput);
    await user.type(loanDaysInput, '30');
    await user.clear(holdDaysInput);
    await user.type(holdDaysInput, '7');

    await user.click(screen.getByRole('button', { name: 'Lưu quy định' }));

    await waitFor(() => {
      expect(screen.getByText('Không lưu được quy định mượn')).toBeInTheDocument();
    });
    expect(screen.getByText('Dữ liệu quy định không hợp lệ')).toBeInTheDocument();
    expect(screen.getByText('Quy định mượn xung đột chính sách')).toBeInTheDocument();
    expect(
      await within(loanDaysItem).findByText('Số ngày mượn vượt mức cho phép'),
    ).toBeInTheDocument();
    expect(
      await within(holdDaysItem).findByText('Số ngày giữ sách không hợp lệ'),
    ).toBeInTheDocument();
    expect(loanDaysInput).toHaveValue('30');
    expect(holdDaysInput).toHaveValue('7');

    await user.click(screen.getByRole('button', { name: 'Lưu quy định' }));

    await waitFor(() => {
      expect(screen.getAllByText('Bạn không có quyền cập nhật quy định mượn.')).toHaveLength(1);
    });
    expect(screen.queryByText('Không lưu được quy định mượn')).not.toBeInTheDocument();
    expect(loanDaysInput).toHaveValue('30');
  });

  // FR-24, NFR-09, SCR-17: không tải được quy định thì tuyệt đối không hiện form hay nút lưu để tránh ghi đè cấu hình bằng dữ liệu rỗng; bấm Thử lại khôi phục được; 403 khi tải hiện trang 403.
  it('hiện trạng thái tải, ẩn form/nút lưu khi tải lỗi kèm Thử lại và hiện 403 khi API tải trả 403', async () => {
    const user = userEvent.setup({ delay: null });
    let resolveInitial;
    const serverError = { status: 500, code: 'INTERNAL_ERROR', message: 'Lỗi máy chủ' };
    const forbiddenError = { status: 403, code: 'FORBIDDEN', message: 'Thiếu quyền' };

    globalThis.fetch = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveInitial = resolve;
          }),
      )
      .mockResolvedValueOnce(createJsonResponse(DEFAULT_RULES))
      .mockResolvedValueOnce(createJsonResponse(forbiddenError, 403));

    const { unmount } = renderLoanRulesRoute(['ROLE_MANAGE']);

    expect(screen.getByRole('status', { name: 'Đang tải quy định mượn' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lưu quy định' })).not.toBeInTheDocument();

    await waitFor(() => expect(resolveInitial).toBeTypeOf('function'));
    resolveInitial(createJsonResponse(serverError, 500));

    await waitFor(() => {
      expect(screen.getByText('Không tải được quy định mượn')).toBeInTheDocument();
    });
    expect(screen.getByText('Lỗi máy chủ')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lưu quy định' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Số ngày mượn')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Thử lại' }));

    await waitFor(() => {
      expect(screen.getByLabelText('Số ngày mượn')).toHaveValue('14');
    });
    expect(screen.getByRole('button', { name: 'Lưu quy định' })).toBeEnabled();
    unmount();

    renderLoanRulesRoute(['ROLE_MANAGE']);
    await waitFor(() => {
      expect(screen.getByText('403')).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: 'Lưu quy định' })).not.toBeInTheDocument();
  });

  // FR-24, SCR-17: bấm Lưu quy định liên tiếp trong khi yêu cầu đầu chưa hoàn tất chỉ được gửi đúng một PUT.
  it('chặn gửi PUT hai lần khi đang lưu quy định mượn', async () => {
    const user = userEvent.setup({ delay: null });
    let resolvePut;
    let putCount = 0;

    globalThis.fetch = vi.fn((url, options = {}) => {
      if (options.method === 'PUT' && url === '/api/loan-rules') {
        putCount += 1;
        return new Promise((resolve) => {
          resolvePut = resolve;
        });
      }
      return Promise.resolve(createJsonResponse(DEFAULT_RULES));
    });

    renderLoanRulesRoute(['ROLE_MANAGE']);

    await waitFor(() => {
      expect(screen.getByLabelText('Số ngày mượn')).toHaveValue('14');
    });

    const saveButton = screen.getByRole('button', { name: 'Lưu quy định' });
    await user.click(saveButton);
    await user.click(saveButton);

    await waitFor(() => {
      expect(putCount).toBe(1);
      expect(saveButton).toBeDisabled();
    });

    resolvePut(createJsonResponse(DEFAULT_RULES));

    await waitFor(() => {
      expect(screen.getByText('Đã lưu quy định mượn')).toBeInTheDocument();
    });
    expect(saveButton).toBeEnabled();
  });
});
