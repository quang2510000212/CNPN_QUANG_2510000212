import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { setForbiddenMutationHandler } from '../../api/apiClient';
import { ApiFeedbackBridge } from '../ApiFeedbackBridge';
import { appTheme } from '../../theme/themeConfig';
import { BookImportModal } from './BookImportModal';

function createJsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => JSON.stringify(data),
  };
}

function renderImportModal({ onImported = vi.fn(), onClose = vi.fn() } = {}) {
  return render(
    <ConfigProvider
      locale={viVN}
      theme={{ ...appTheme, token: { ...appTheme.token, motion: false } }}
    >
      <AntdApp>
        <ApiFeedbackBridge />
        <BookImportModal onImported={onImported} onClose={onClose} />
      </AntdApp>
    </ConfigProvider>,
  );
}

describe('BookImportModal (FR-18, SCR-07, CQ2-85)', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    setForbiddenMutationHandler(null);
    vi.restoreAllMocks();
  });

  // FR-18, SCR-07: chỉ nhận file .xlsx tối đa 5 MB và báo lỗi sớm khi chọn file không hợp lệ.
  it('báo lỗi sớm khi chọn file không phải .xlsx hoặc vượt quá 5 MB', () => {
    renderImportModal();

    const fileInput = screen.getByLabelText(/^File Excel/);
    const importButton = screen.getByRole('button', { name: 'Import' });
    expect(importButton).toBeDisabled();

    const csvFile = new File(['a,b'], 'books.csv', { type: 'text/csv' });
    fireEvent.change(fileInput, { target: { files: [csvFile] } });
    expect(screen.getByText('Chỉ chấp nhận file Excel định dạng .xlsx.')).toBeInTheDocument();
    expect(importButton).toBeDisabled();

    const hugeFile = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'huge.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    fireEvent.change(fileInput, { target: { files: [hugeFile] } });
    expect(screen.getByText('Kích thước file import tối đa 5 MB.')).toBeInTheDocument();
    expect(importButton).toBeDisabled();
  });

  // FR-18, SCR-07: importedRows = 0 kèm lỗi hiển thị câu cảnh báo, bảng lỗi theo dòng và không tải lại bảng sách; chọn file khác xóa kết quả cũ.
  it('hiển thị câu "Chưa nhập dòng nào, sửa file rồi thử lại", bảng lỗi và xóa kết quả cũ khi chọn file khác', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      createJsonResponse({
        importedRows: 0,
        skippedRows: 2,
        errors: [{ row: 5, message: 'Giá sách phải lớn hơn 0' }],
      }),
    );
    globalThis.fetch = fetchMock;
    const onImported = vi.fn();

    renderImportModal({ onImported });

    const fileInput = screen.getByLabelText(/^File Excel/);
    const firstFile = new File(['xlsx'], 'books-v1.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    fireEvent.change(fileInput, { target: { files: [firstFile] } });
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));

    await waitFor(() => {
      expect(screen.getByText('Chưa nhập dòng nào, sửa file rồi thử lại')).toBeInTheDocument();
    });
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText('Giá sách phải lớn hơn 0')).toBeInTheDocument();
    expect(onImported).not.toHaveBeenCalled();

    const formData = fetchMock.mock.calls[0][1].body;
    expect(formData).toBeInstanceOf(FormData);
    expect(formData.get('file')).toBe(firstFile);
    expect(formData.get('skipInvalidRows')).toBe('false');

    // Chọn file khác phải xóa kết quả cũ.
    const secondFile = new File(['xlsx2'], 'books-v2.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    fireEvent.change(fileInput, { target: { files: [secondFile] } });
    expect(screen.queryByText('Chưa nhập dòng nào, sửa file rồi thử lại')).not.toBeInTheDocument();
    expect(screen.queryByText('Giá sách phải lớn hơn 0')).not.toBeInTheDocument();
  });

  // FR-18, SCR-07: chọn "Bỏ qua dòng lỗi", chặn bấm Import hai lần và tải lại bảng sách khi importedRows >= 1.
  it('gửi skipInvalidRows=true, chặn bấm hai lần và gọi onImported khi nhập được ít nhất 1 dòng', async () => {
    let resolveImport;
    const fetchMock = vi.fn().mockReturnValueOnce(
      new Promise((resolve) => {
        resolveImport = resolve;
      }),
    );
    globalThis.fetch = fetchMock;
    const onImported = vi.fn();

    renderImportModal({ onImported });

    const file = new File(['xlsx'], 'books.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    fireEvent.change(screen.getByLabelText(/^File Excel/), { target: { files: [file] } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Bỏ qua dòng lỗi' }));

    const importButton = screen.getByRole('button', { name: 'Import' });
    fireEvent.click(importButton);
    fireEvent.click(importButton);

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(importButton).toBeDisabled();
    expect(fetchMock.mock.calls[0][1].body.get('skipInvalidRows')).toBe('true');

    resolveImport(
      createJsonResponse({
        importedRows: 3,
        skippedRows: 1,
        errors: [{ row: 4, message: 'ISBN đã tồn tại' }],
      }),
    );

    await waitFor(() => {
      expect(onImported).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByText('ISBN đã tồn tại')).toBeInTheDocument();
  });

  // FR-18, SCR-07: lỗi 400 INVALID_FILE từ server phải hiển thị đúng message server.
  it('hiển thị đúng message từ server khi nhận lỗi INVALID_FILE', async () => {
    globalThis.fetch = vi.fn().mockResolvedValueOnce(
      createJsonResponse(
        {
          status: 400,
          code: 'INVALID_FILE',
          message: 'File không đúng định dạng mẫu Excel.',
          errors: [],
        },
        400,
      ),
    );

    renderImportModal();

    const file = new File(['broken'], 'broken.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    fireEvent.change(screen.getByLabelText(/^File Excel/), { target: { files: [file] } });
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));

    await waitFor(() => {
      expect(screen.getByText('File không đúng định dạng mẫu Excel.')).toBeInTheDocument();
    });
  });
});
