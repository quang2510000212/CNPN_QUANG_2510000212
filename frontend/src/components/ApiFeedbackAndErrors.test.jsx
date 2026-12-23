import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { apiClient, ApiError, setForbiddenMutationHandler } from '../api/apiClient';
import { appTheme } from '../theme/themeConfig';
import { ApiErrorState } from './ApiErrorState';
import { ApiFeedbackBridge } from './ApiFeedbackBridge';

function SampleMutationForm() {
  const [roleName, setRoleName] = useState('');
  const [submitCount, setSubmitCount] = useState(0);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitCount((count) => count + 1);
    try {
      await apiClient.post('/roles', { name: roleName });
    } catch {
      // Lỗi 403 đã được thông báo tập trung; giữ nguyên trang và dữ liệu form.
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <label htmlFor="role-name-input">Tên vai trò</label>
      <input
        id="role-name-input"
        value={roleName}
        onChange={(event) => setRoleName(event.target.value)}
      />
      <button type="submit">Lưu</button>
      <span data-testid="submit-count">{submitCount}</span>
    </form>
  );
}

describe('Xử lý lỗi 403 giữa GET và thao tác ghi', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    setForbiddenMutationHandler(null);
    vi.restoreAllMocks();
  });

  // FR-04: GET tải dữ liệu bị 403 phải hiển thị trang 403 dùng chung kèm nút về trang chủ.
  it('hiển thị trang 403 khi ApiErrorState nhận lỗi 403 từ GET', () => {
    const forbiddenError = new ApiError({
      status: 403,
      code: 'FORBIDDEN',
      message: 'Thiếu quyền truy cập',
    });

    render(
      <ConfigProvider locale={viVN} theme={appTheme}>
        <MemoryRouter>
          <ApiErrorState error={forbiddenError} onRetry={vi.fn()} />
        </MemoryRouter>
      </ConfigProvider>,
    );

    expect(screen.getByText('403')).toBeInTheDocument();
    expect(screen.getByText('Bạn không có quyền truy cập trang này.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Về trang chủ' })).toBeInTheDocument();
  });

  // FR-04, NFR-09: lỗi tải dữ liệu khác 403 phải hiển thị ErrorState kèm nút Thử lại.
  it('hiển thị ErrorState kèm nút Thử lại cho lỗi tải dữ liệu không phải 403', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const serverError = new ApiError({
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'Máy chủ đang bận',
    });

    render(
      <ConfigProvider locale={viVN} theme={appTheme}>
        <MemoryRouter>
          <ApiErrorState error={serverError} title="Không tải được hồ sơ" onRetry={onRetry} />
        </MemoryRouter>
      </ConfigProvider>,
    );

    expect(screen.getByText('Không tải được hồ sơ')).toBeInTheDocument();
    expect(screen.getByText('Máy chủ đang bận')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  // FR-04: POST/PUT/DELETE bị 403 phải hiện thông báo tiếng Việt của server qua antd message và giữ nguyên trang cùng dữ liệu form.
  it('hiện thông báo tiếng Việt từ server và giữ nguyên dữ liệu form khi POST trả 403', async () => {
    const user = userEvent.setup();
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      headers: new Headers({ 'content-type': 'application/json' }),
      text: async () =>
        JSON.stringify({
          status: 403,
          code: 'FORBIDDEN',
          message: 'Bạn không có quyền tạo vai trò mới.',
          errors: [],
        }),
    });

    render(
      <ConfigProvider locale={viVN} theme={appTheme}>
        <AntdApp>
          <ApiFeedbackBridge />
          <SampleMutationForm />
        </AntdApp>
      </ConfigProvider>,
    );

    const input = screen.getByLabelText('Tên vai trò');
    await user.type(input, 'THU_KHO');
    await user.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => {
      expect(screen.getByText('Bạn không có quyền tạo vai trò mới.')).toBeInTheDocument();
    });
    expect(input).toHaveValue('THU_KHO');
    expect(screen.queryByText('403')).not.toBeInTheDocument();
  });
});
