import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ErrorState } from './ErrorState';

describe('ErrorState', () => {
  // NFR-09, 04-thiet-ke-ui mục 1: khối lỗi phải hiển thị nguyên nhân và gọi lại hàm khi bấm Thử lại.
  it('gọi lại hàm onRetry khi người dùng bấm nút Thử lại', async () => {
    const user = userEvent.setup();
    const handleRetry = vi.fn();

    render(
      <ErrorState
        title="Không tải được danh sách sách"
        description="Vui lòng kiểm tra kết nối và thử lại."
        onRetry={handleRetry}
      />,
    );

    expect(screen.getByText('Không tải được danh sách sách')).toBeInTheDocument();
    expect(screen.getByText('Vui lòng kiểm tra kết nối và thử lại.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Thử lại' }));

    expect(handleRetry).toHaveBeenCalledTimes(1);
  });
});
