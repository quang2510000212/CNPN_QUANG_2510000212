import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import dayjs from 'dayjs';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { ApiError } from '../../api/apiClient';
import { downloadReport } from '../../api/reportsApi';
import { appTheme } from '../../theme/themeConfig';
import { validateReportPeriod } from './reportExportHelpers';
import { ReportExportTab } from './ReportExportTab';

vi.mock('../../api/reportsApi', () => ({
  downloadReport: vi.fn(),
}));

function renderReportExportTab() {
  return render(
    <ConfigProvider
      locale={viVN}
      theme={{ ...appTheme, token: { ...appTheme.token, motion: false } }}
    >
      <AntdApp>
        <ReportExportTab />
      </AntdApp>
    </ConfigProvider>,
  );
}

async function selectDateRange(user, card, fromText, toText) {
  const startInput = within(card).getByPlaceholderText('Từ ngày');
  const endInput = within(card).getByPlaceholderText('Đến ngày');

  await user.click(startInput);
  await user.type(startInput, `${fromText}{Enter}`);
  await user.click(endInput);
  await user.type(endInput, `${toText}{Enter}`);
}

describe('ReportExportTab (FR-38, SCR-14)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // FR-38, SCR-14: xuất báo cáo mượn trả hoặc tiền phạt khi chưa chọn đủ kỳ phải hiện "Vui lòng chọn kỳ báo cáo" và không gọi API; quá hạn không có ô chọn kỳ.
  it('FR-38: báo "Vui lòng chọn kỳ báo cáo" và không gọi API khi chưa chọn đủ kỳ ở mượn trả và tiền phạt', async () => {
    const user = userEvent.setup({ delay: null });

    renderReportExportTab();

    const loansCard = screen.getByRole('region', { name: 'Mượn trả theo kỳ' });
    const overdueCard = screen.getByRole('region', { name: 'Quá hạn hiện tại' });
    const finesCard = screen.getByRole('region', { name: 'Tiền phạt theo kỳ' });

    expect(within(overdueCard).queryAllByRole('textbox')).toHaveLength(0);

    await user.click(within(loansCard).getByRole('button', { name: 'Xuất PDF Mượn trả theo kỳ' }));
    expect(within(loansCard).getByText('Vui lòng chọn kỳ báo cáo')).toBeInTheDocument();

    await user.click(
      within(finesCard).getByRole('button', { name: 'Xuất Excel Tiền phạt theo kỳ' }),
    );
    expect(within(finesCard).getByText('Vui lòng chọn kỳ báo cáo')).toBeInTheDocument();

    expect(downloadReport).not.toHaveBeenCalled();
  });

  // FR-38, SCR-14: kỳ đúng 366 ngày tính cả hai đầu được xuất với ngày yyyy-MM-dd đúng ngày chọn, kỳ 367 ngày bị chặn với "Kỳ báo cáo tối đa 366 ngày" và không gọi API; đếm ngày không lệch múi giờ.
  it('FR-38: cho phép kỳ đúng 366 ngày với đúng yyyy-MM-dd và chặn kỳ 367 ngày không gọi API', async () => {
    const user = userEvent.setup({ delay: null });
    downloadReport.mockResolvedValue({ blob: new Blob(), filename: 'bao-cao-loans.pdf' });

    const { unmount } = renderReportExportTab();

    const loansCard = screen.getByRole('region', { name: 'Mượn trả theo kỳ' });
    await selectDateRange(user, loansCard, '01/01/2026', '01/01/2027');
    await user.click(within(loansCard).getByRole('button', { name: 'Xuất PDF Mượn trả theo kỳ' }));

    await waitFor(() => {
      expect(downloadReport).toHaveBeenCalledTimes(1);
    });
    expect(downloadReport).toHaveBeenCalledWith(
      'loans',
      { format: 'pdf', from: '2026-01-01', to: '2027-01-01' },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    unmount();

    vi.clearAllMocks();
    renderReportExportTab();

    const loansCardTooLong = screen.getByRole('region', { name: 'Mượn trả theo kỳ' });
    await selectDateRange(user, loansCardTooLong, '01/01/2026', '02/01/2027');
    await user.click(
      within(loansCardTooLong).getByRole('button', { name: 'Xuất PDF Mượn trả theo kỳ' }),
    );

    expect(within(loansCardTooLong).getByText('Kỳ báo cáo tối đa 366 ngày')).toBeInTheDocument();
    expect(downloadReport).not.toHaveBeenCalled();

    expect(
      validateReportPeriod([dayjs('2028-01-01T23:59:59'), dayjs('2028-12-31T00:00:01')]),
    ).toEqual({
      valid: true,
      from: '2028-01-01',
      to: '2028-12-31',
      error: null,
    });
    expect(validateReportPeriod([dayjs('2028-01-01'), dayjs('2029-01-01')])).toEqual({
      valid: false,
      from: null,
      to: null,
      error: 'Kỳ báo cáo tối đa 366 ngày',
    });
  });

  // FR-38, SCR-14: báo cáo quá hạn hiện tại gọi API không kèm from/to; báo cáo tiền phạt dùng kỳ riêng và gửi đúng ngày yyyy-MM-dd.
  it('FR-38: báo cáo quá hạn gọi không kèm from/to và tiền phạt gửi đúng ngày yyyy-MM-dd', async () => {
    const user = userEvent.setup({ delay: null });
    downloadReport.mockResolvedValue({ blob: new Blob(), filename: 'bao-cao.xlsx' });

    renderReportExportTab();

    const overdueCard = screen.getByRole('region', { name: 'Quá hạn hiện tại' });
    await user.click(
      within(overdueCard).getByRole('button', { name: 'Xuất Excel Quá hạn hiện tại' }),
    );

    await waitFor(() => {
      expect(downloadReport).toHaveBeenCalledTimes(1);
    });
    const [overdueType, overdueParams, overdueOptions] = downloadReport.mock.calls[0];
    expect(overdueType).toBe('overdue');
    expect(overdueParams).toEqual({ format: 'xlsx' });
    expect('from' in overdueParams).toBe(false);
    expect('to' in overdueParams).toBe(false);
    expect(overdueOptions.signal).toBeInstanceOf(AbortSignal);

    const finesCard = screen.getByRole('region', { name: 'Tiền phạt theo kỳ' });
    await selectDateRange(user, finesCard, '15/03/2027', '31/03/2027');
    await user.click(
      within(finesCard).getByRole('button', { name: 'Xuất Excel Tiền phạt theo kỳ' }),
    );

    await waitFor(() => {
      expect(downloadReport).toHaveBeenCalledTimes(2);
    });
    expect(downloadReport).toHaveBeenLastCalledWith(
      'fines',
      { format: 'xlsx', from: '2027-03-15', to: '2027-03-31' },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  // FR-38, SCR-14: nút PDF và Excel có trạng thái đang xuất độc lập nhau và chặn bấm hai lần bằng ref để không gửi trùng yêu cầu tải.
  it('FR-38: mỗi nút PDF và Excel có trạng thái đang xuất riêng và chặn bấm hai lần', async () => {
    let resolvePdf;
    let resolveXlsx;

    downloadReport
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolvePdf = resolve;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveXlsx = resolve;
          }),
      );

    renderReportExportTab();

    const overdueCard = screen.getByRole('region', { name: 'Quá hạn hiện tại' });
    const pdfButton = within(overdueCard).getByRole('button', {
      name: 'Xuất PDF Quá hạn hiện tại',
    });
    const excelButton = within(overdueCard).getByRole('button', {
      name: 'Xuất Excel Quá hạn hiện tại',
    });

    fireEvent.click(pdfButton);
    fireEvent.click(pdfButton);

    expect(downloadReport).toHaveBeenCalledTimes(1);
    expect(downloadReport).toHaveBeenCalledWith(
      'overdue',
      { format: 'pdf' },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );

    await waitFor(() => {
      expect(pdfButton).toBeDisabled();
      expect(pdfButton).toHaveClass('ant-btn-loading');
    });
    expect(excelButton).toBeEnabled();
    expect(excelButton).not.toHaveClass('ant-btn-loading');

    fireEvent.click(excelButton);
    fireEvent.click(excelButton);

    expect(downloadReport).toHaveBeenCalledTimes(2);
    await waitFor(() => {
      expect(excelButton).toBeDisabled();
      expect(excelButton).toHaveClass('ant-btn-loading');
    });

    await act(async () => {
      resolvePdf({ blob: new Blob(), filename: 'bao-cao-overdue.pdf' });
    });

    await waitFor(() => {
      expect(pdfButton).toBeEnabled();
      expect(pdfButton).not.toHaveClass('ant-btn-loading');
    });
    expect(excelButton).toBeDisabled();

    await act(async () => {
      resolveXlsx({ blob: new Blob(), filename: 'bao-cao-overdue.xlsx' });
    });

    await waitFor(() => {
      expect(excelButton).toBeEnabled();
      expect(excelButton).not.toHaveClass('ant-btn-loading');
    });
  });

  // FR-38, SCR-14: lỗi xuất báo cáo phải hiện nguyên văn message của server, khi không có message thì hiện "Không xuất được báo cáo".
  it('FR-38: hiển thị đúng message lỗi từ server và câu mặc định khi không có message', async () => {
    const user = userEvent.setup({ delay: null });

    downloadReport
      .mockRejectedValueOnce(
        new ApiError({
          status: 400,
          code: 'VALIDATION_ERROR',
          message: 'Kỳ báo cáo không hợp lệ từ server',
        }),
      )
      .mockRejectedValueOnce(new Error(''));

    renderReportExportTab();

    const overdueCard = screen.getByRole('region', { name: 'Quá hạn hiện tại' });
    const pdfButton = within(overdueCard).getByRole('button', {
      name: 'Xuất PDF Quá hạn hiện tại',
    });

    await user.click(pdfButton);

    await waitFor(() => {
      expect(
        within(overdueCard).getByText('Kỳ báo cáo không hợp lệ từ server'),
      ).toBeInTheDocument();
    });

    await user.click(pdfButton);

    await waitFor(() => {
      expect(within(overdueCard).getByText('Không xuất được báo cáo')).toBeInTheDocument();
    });
  });

  // FR-38: khi rời trang phải hủy yêu cầu xuất đang chạy bằng AbortController, bỏ qua AbortError và không cập nhật state sau khi gỡ.
  it('FR-38: hủy yêu cầu đang xuất bằng AbortController khi gỡ component và bỏ qua AbortError', async () => {
    let capturedSignal;
    let rejectDownload;

    downloadReport.mockImplementationOnce((_, __, { signal }) => {
      capturedSignal = signal;
      return new Promise((_, reject) => {
        rejectDownload = reject;
      });
    });

    const { unmount } = renderReportExportTab();

    const overdueCard = screen.getByRole('region', { name: 'Quá hạn hiện tại' });
    fireEvent.click(within(overdueCard).getByRole('button', { name: 'Xuất PDF Quá hạn hiện tại' }));

    await waitFor(() => {
      expect(capturedSignal).toBeInstanceOf(AbortSignal);
    });
    expect(capturedSignal.aborted).toBe(false);

    unmount();

    expect(capturedSignal.aborted).toBe(true);

    await act(async () => {
      rejectDownload(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
    });

    vi.clearAllMocks();
    downloadReport.mockRejectedValueOnce(
      Object.assign(new Error('Aborted'), { name: 'AbortError' }),
    );

    renderReportExportTab();
    const freshCard = screen.getByRole('region', { name: 'Quá hạn hiện tại' });
    fireEvent.click(within(freshCard).getByRole('button', { name: 'Xuất PDF Quá hạn hiện tại' }));

    await waitFor(() => {
      expect(downloadReport).toHaveBeenCalledTimes(1);
    });
    expect(within(freshCard).queryByText('Không xuất được báo cáo')).not.toBeInTheDocument();
    expect(within(freshCard).queryByRole('alert')).not.toBeInTheDocument();
  });
});
