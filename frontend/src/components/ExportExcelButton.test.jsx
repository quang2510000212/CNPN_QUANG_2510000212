import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { appTheme } from '../theme/themeConfig';
import { ExportExcelButton } from './ExportExcelButton';

function renderExportButton(props) {
  return render(
    <ConfigProvider
      locale={viVN}
      theme={{ ...appTheme, token: { ...appTheme.token, motion: false } }}
    >
      <AntdApp>
        <ExportExcelButton {...props} />
      </AntdApp>
    </ConfigProvider>,
  );
}

describe('ExportExcelButton (FR-19, CQ2-87)', () => {
  // FR-19, 04-thiet-ke-ui mục 4: hiển thị trạng thái đang xuất và chặn bấm đúp khi đang tải file.
  it('hiển thị trạng thái đang xuất và chặn bấm đúp trong lúc đang xử lý', async () => {
    let resolveExport;
    const onExport = vi.fn().mockReturnValueOnce(
      new Promise((resolve) => {
        resolveExport = resolve;
      }),
    );

    renderExportButton({ onExport });

    const button = screen.getByRole('button', { name: /Xuất Excel/i });
    fireEvent.click(button);
    fireEvent.click(button);

    expect(onExport).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /Đang xuất/i })).toBeDisabled();

    resolveExport();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Xuất Excel/i })).toBeEnabled();
    });
  });

  // FR-04, FR-19: lỗi khi xuất file (gồm cả 403 vì là thao tác đọc) phải báo message cho người dùng.
  it('hiển thị thông báo lỗi khi tải file xuất thất bại kể cả mã 403', async () => {
    const onExport = vi
      .fn()
      .mockRejectedValueOnce({ status: 403, message: 'Bạn không có quyền xuất dữ liệu.' });

    renderExportButton({ onExport });

    fireEvent.click(screen.getByRole('button', { name: /Xuất Excel/i }));

    await waitFor(() => {
      expect(screen.getByText('Bạn không có quyền xuất dữ liệu.')).toBeInTheDocument();
    });
  });
});
