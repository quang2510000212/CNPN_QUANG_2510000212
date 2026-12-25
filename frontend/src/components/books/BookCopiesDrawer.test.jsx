import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { setForbiddenMutationHandler } from '../../api/apiClient';
import { GUEST_AUTH_STATE } from '../../auth/authContext';
import { AuthProvider } from '../../auth/AuthProvider';
import { ApiFeedbackBridge } from '../ApiFeedbackBridge';
import { useBookCopies } from '../../hooks/useBookCopies';
import { appTheme } from '../../theme/themeConfig';
import { BookCopiesDrawer } from './BookCopiesDrawer';

function createJsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => (status === 204 ? '' : JSON.stringify(data)),
  };
}

const SAMPLE_BOOK = { id: 1, title: 'Số đỏ' };

function renderCopiesDrawer({
  permissions = ['BOOK_VIEW', 'BOOK_MANAGE'],
  onCopiesChanged = vi.fn(),
  onClose = vi.fn(),
} = {}) {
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
          }}
        >
          <MemoryRouter initialEntries={['/quan-ly/sach']}>
            <BookCopiesDrawer
              book={SAMPLE_BOOK}
              onCopiesChanged={onCopiesChanged}
              onClose={onClose}
            />
          </MemoryRouter>
        </AuthProvider>
      </AntdApp>
    </ConfigProvider>,
  );
}

describe('BookCopiesDrawer (FR-14, SCR-07, CQ2-77)', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    setForbiddenMutationHandler(null);
    vi.restoreAllMocks();
  });

  // FR-05, FR-14, SCR-07: quyền BOOK_VIEW chỉ xem được danh sách bản sao với đủ 5 nhãn tiếng Việt, ẩn Thêm/Sửa/Xóa.
  it('hiển thị đủ 5 nhãn trạng thái tiếng Việt và ẩn nút ghi khi chỉ có quyền BOOK_VIEW', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      createJsonResponse([
        { id: 1, barcode: 'BC01', shelfLocation: 'Kệ A1', status: 'AVAILABLE' },
        { id: 2, barcode: 'BC02', shelfLocation: 'Kệ A2', status: 'BORROWED' },
        { id: 3, barcode: 'BC03', shelfLocation: null, status: 'RESERVED' },
        { id: 4, barcode: 'BC04', shelfLocation: 'Kệ B1', status: 'DAMAGED' },
        { id: 5, barcode: 'BC05', shelfLocation: 'Kệ B2', status: 'LOST' },
      ]),
    );
    globalThis.fetch = fetchMock;

    renderCopiesDrawer({ permissions: ['BOOK_VIEW'] });

    await waitFor(() => {
      expect(screen.getByText('BC01')).toBeInTheDocument();
    });
    expect(fetchMock.mock.calls[0][0]).toBe('/api/books/1/copies');
    expect(screen.getByText('Sẵn sàng')).toBeInTheDocument();
    expect(screen.getByText('Đang mượn')).toBeInTheDocument();
    expect(screen.getByText('Đã đặt trước')).toBeInTheDocument();
    expect(screen.getByText('Hư hỏng')).toBeInTheDocument();
    expect(screen.getByText('Mất')).toBeInTheDocument();

    expect(screen.queryByRole('button', { name: /Thêm bản sao/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sửa bản sao BC01' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xóa bản sao BC01' })).not.toBeInTheDocument();
  });

  // FR-14, NFR-09: hiển thị trạng thái đang tải rồi trạng thái rỗng khi đầu sách chưa có bản sao.
  it('hiển thị trạng thái đang tải và trạng thái rỗng khi chưa có bản sao', async () => {
    let resolveCopies;
    globalThis.fetch = vi.fn().mockReturnValueOnce(
      new Promise((resolve) => {
        resolveCopies = resolve;
      }),
    );

    renderCopiesDrawer();

    expect(screen.getByRole('status')).toBeInTheDocument();

    resolveCopies(createJsonResponse([]));

    await waitFor(() => {
      expect(screen.getByText('Chưa có bản sao nào.')).toBeInTheDocument();
    });
  });

  // FR-14, NFR-09: khi tải danh sách bản sao lỗi phải hiển thị Alert kèm nút Thử lại.
  it('hiển thị trạng thái lỗi kèm nút Thử lại khi tải bản sao thất bại', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(
        createJsonResponse({ status: 500, code: 'INTERNAL_ERROR', message: 'Lỗi máy chủ' }, 500),
      )
      .mockResolvedValueOnce(
        createJsonResponse([
          { id: 1, barcode: 'BC01', shelfLocation: 'Kệ A1', status: 'AVAILABLE' },
        ]),
      );

    renderCopiesDrawer();

    await waitFor(() => {
      expect(screen.getByText('Không thể tải danh sách bản sao')).toBeInTheDocument();
    });
    expect(screen.getByText('Lỗi máy chủ')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));

    await waitFor(() => {
      expect(screen.getByText('BC01')).toBeInTheDocument();
    });
  });

  // FR-04, FR-14: khi GET /api/books/{id}/copies trả 403 thì hiển thị trang 403 qua ApiErrorState.
  it('hiển thị trang 403 khi API tải bản sao trả mã 403', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(
        createJsonResponse({ status: 403, code: 'FORBIDDEN', message: 'Thiếu quyền' }, 403),
      );

    renderCopiesDrawer();

    await waitFor(() => {
      expect(screen.getByText('403')).toBeInTheDocument();
    });
  });

  // FR-14, SCR-07: thêm bản sao chỉ có mã vạch và vị trí kệ; lỗi 409 hiện dưới mã vạch; chặn bấm Lưu hai lần.
  it('báo lỗi 409 dưới mã vạch, chặn bấm Lưu hai lần và gửi null khi vị trí kệ trống lúc thêm', async () => {
    let resolveCreate;
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(createJsonResponse([]))
      .mockResolvedValueOnce(
        createJsonResponse(
          { status: 409, code: 'CONFLICT', message: 'Mã vạch đã tồn tại', errors: [] },
          409,
        ),
      )
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveCreate = resolve;
        }),
      );
    globalThis.fetch = fetchMock;
    const onCopiesChanged = vi.fn();

    renderCopiesDrawer({ onCopiesChanged });

    await waitFor(() => {
      expect(screen.getByText('Chưa có bản sao nào.')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Thêm bản sao/i }));
    expect(screen.queryByLabelText('Trạng thái')).not.toBeInTheDocument();

    const barcodeInput = screen.getByLabelText('Mã vạch');
    const saveButton = screen.getByRole('button', { name: 'Lưu' });

    fireEvent.change(barcodeInput, { target: { value: 'BC01' } });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(screen.getByText('Mã vạch đã tồn tại')).toBeInTheDocument();
    });

    fireEvent.change(barcodeInput, { target: { value: '  BC09  ' } });
    fireEvent.click(saveButton);
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });
    expect(saveButton).toBeDisabled();

    resolveCreate(
      createJsonResponse({ id: 9, barcode: 'BC09', shelfLocation: null, status: 'AVAILABLE' }, 201),
    );

    await waitFor(() => {
      expect(screen.getByText('BC09')).toBeInTheDocument();
    });
    expect(onCopiesChanged).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({
      barcode: 'BC09',
      shelfLocation: null,
    });
  });

  // FR-14, FR-31, SCR-07: sửa bản sao không cho chọn Đang mượn/Đã đặt trước; phản hồi PUT trả RESERVED phải hiển thị Đã đặt trước.
  it('không cho chọn Đang mượn hay Đã đặt trước và hiển thị đúng RESERVED khi PUT trả về', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        createJsonResponse([{ id: 5, barcode: 'BC05', shelfLocation: 'Kệ C1', status: 'DAMAGED' }]),
      )
      .mockResolvedValueOnce(
        createJsonResponse({ id: 5, barcode: 'BC05', shelfLocation: 'Kệ C2', status: 'RESERVED' }),
      );
    globalThis.fetch = fetchMock;
    const onCopiesChanged = vi.fn();

    renderCopiesDrawer({ onCopiesChanged });

    await waitFor(() => {
      expect(screen.getByText('BC05')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Sửa bản sao BC05' }));
    expect(screen.getByLabelText('Mã vạch')).toBeDisabled();

    fireEvent.mouseDown(screen.getByLabelText('Trạng thái'));
    expect(await screen.findByTitle('Sẵn sàng')).toBeInTheDocument();
    expect(screen.getAllByTitle('Hư hỏng').length).toBeGreaterThan(0);
    expect(screen.getByTitle('Mất')).toBeInTheDocument();
    expect(screen.queryByTitle('Đang mượn')).not.toBeInTheDocument();
    expect(screen.queryByTitle('Đã đặt trước')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTitle('Sẵn sàng'));
    fireEvent.change(screen.getByLabelText('Vị trí kệ'), { target: { value: 'Kệ C2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => {
      expect(screen.getByText('Đã đặt trước')).toBeInTheDocument();
    });
    expect(screen.getByText('Kệ C2')).toBeInTheDocument();
    expect(onCopiesChanged).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[1][0]).toBe('/api/copies/5');
    expect(fetchMock.mock.calls[1][1].method).toBe('PUT');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
      shelfLocation: 'Kệ C2',
      status: 'AVAILABLE',
    });
  });

  // FR-14, SCR-07: bản sao đang ở trạng thái Đang mượn chỉ sửa được kệ và PUT gửi lại đúng trạng thái cũ BORROWED.
  it('chỉ cho sửa vị trí kệ với bản sao Đang mượn và gửi lại đúng trạng thái cũ BORROWED', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        createJsonResponse([
          { id: 6, barcode: 'BC06', shelfLocation: 'Kệ A1', status: 'BORROWED' },
        ]),
      )
      .mockResolvedValueOnce(
        createJsonResponse({ id: 6, barcode: 'BC06', shelfLocation: null, status: 'BORROWED' }),
      );
    globalThis.fetch = fetchMock;
    const onCopiesChanged = vi.fn();

    renderCopiesDrawer({ onCopiesChanged });

    await waitFor(() => {
      expect(screen.getByText('BC06')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Sửa bản sao BC06' }));

    expect(screen.getByLabelText('Trạng thái')).toBeDisabled();
    expect(
      screen.getByText('Không thể đổi tay trạng thái Đang mượn hoặc Đã đặt trước.'),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Vị trí kệ'), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => {
      expect(onCopiesChanged).toHaveBeenCalledTimes(1);
    });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
      shelfLocation: null,
      status: 'BORROWED',
    });
  });

  // FR-14, SCR-07: xóa bản sao đang mượn hoặc có lịch sử (409) phải hiển thị đúng message từ server.
  it('hiển thị thông báo lỗi 409 từ server khi xóa bản sao đang có lịch sử', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(
        createJsonResponse([
          { id: 7, barcode: 'BC07', shelfLocation: 'Kệ D1', status: 'BORROWED' },
        ]),
      )
      .mockResolvedValueOnce(
        createJsonResponse(
          { status: 409, code: 'CONFLICT', message: 'Không xóa được bản sao đang được mượn' },
          409,
        ),
      );

    renderCopiesDrawer();

    await waitFor(() => {
      expect(screen.getByText('BC07')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Xóa bản sao BC07' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Xóa' }));

    await waitFor(() => {
      expect(screen.getByText('Không xóa được bản sao đang được mượn')).toBeInTheDocument();
    });
    expect(screen.getByText('BC07')).toBeInTheDocument();
  });

  // FR-14, SCR-07: xóa bản sao thành công bỏ bản sao khỏi bảng và gọi onCopiesChanged để cập nhật bảng sách.
  it('xóa bản sao thành công, bỏ khỏi bảng và gọi onCopiesChanged', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        createJsonResponse([
          { id: 21, barcode: 'BC21', shelfLocation: 'Kệ Z1', status: 'AVAILABLE' },
        ]),
      )
      .mockResolvedValueOnce(createJsonResponse(undefined, 204));
    globalThis.fetch = fetchMock;
    const onCopiesChanged = vi.fn();

    renderCopiesDrawer({ onCopiesChanged });

    await waitFor(() => {
      expect(screen.getByText('BC21')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Xóa bản sao BC21' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Xóa' }));

    await waitFor(() => {
      expect(screen.getByText('Chưa có bản sao nào.')).toBeInTheDocument();
    });
    expect(onCopiesChanged).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[1][0]).toBe('/api/copies/21');
    expect(fetchMock.mock.calls[1][1].method).toBe('DELETE');
  });

  // FR-14: phản hồi danh sách bản sao cũ về muộn không được ghi đè phản hồi mới hơn khi đổi sách hoặc tải lại.
  it('không ghi đè danh sách bản sao mới khi phản hồi cũ về muộn', async () => {
    let resolveBook1;
    let resolveBook2;
    const fetchMock = vi
      .fn()
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveBook1 = resolve;
        }),
      )
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveBook2 = resolve;
        }),
      );
    globalThis.fetch = fetchMock;

    const { result, rerender } = renderHook(({ id }) => useBookCopies(id), {
      initialProps: { id: 1 },
    });

    rerender({ id: 2 });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    await act(async () => {
      resolveBook2(
        createJsonResponse([
          { id: 20, barcode: 'BC-BOOK-2', shelfLocation: null, status: 'AVAILABLE' },
        ]),
      );
    });

    await waitFor(() => {
      expect(result.current.items[0].barcode).toBe('BC-BOOK-2');
    });

    await act(async () => {
      resolveBook1(
        createJsonResponse([
          { id: 10, barcode: 'BC-BOOK-1-CU', shelfLocation: null, status: 'AVAILABLE' },
        ]),
      );
    });

    expect(result.current.items[0].barcode).toBe('BC-BOOK-2');
  });

  // FR-31, SCR-07: khi thêm bản sao mới cho đầu sách có người đang chờ, server trả RESERVED; bảng phải hiện Đã đặt trước và thông báo rõ để thủ thư không xếp sách ra kệ tự do.
  it('hiển thị Đã đặt trước và thông báo đã giữ cho người đặt trước khi thêm bản sao trả về RESERVED', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(createJsonResponse([]))
      .mockResolvedValueOnce(
        createJsonResponse(
          { id: 31, barcode: 'BC31', shelfLocation: 'Kệ A3', status: 'RESERVED' },
          201,
        ),
      );
    globalThis.fetch = fetchMock;
    const onCopiesChanged = vi.fn();

    renderCopiesDrawer({ onCopiesChanged });

    await screen.findByText('Chưa có bản sao nào.');

    fireEvent.click(screen.getByRole('button', { name: /Thêm bản sao/i }));
    fireEvent.change(screen.getByLabelText('Mã vạch'), { target: { value: 'BC31' } });
    fireEvent.change(screen.getByLabelText('Vị trí kệ'), { target: { value: 'Kệ A3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    expect(fetchMock.mock.calls[1][0]).toBe('/api/books/1/copies');
    expect(fetchMock.mock.calls[1][1].method).toBe('POST');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
      barcode: 'BC31',
      shelfLocation: 'Kệ A3',
    });

    expect(
      await screen.findByText('Đã thêm bản sao mới. Bản sao đã được giữ cho người đặt trước.'),
    ).toBeInTheDocument();

    const row = (await screen.findByText('BC31')).closest('tr');
    expect(within(row).getByText('Kệ A3')).toBeInTheDocument();
    expect(within(row).getByText('Đã đặt trước')).toBeInTheDocument();
    expect(within(row).queryByText('Sẵn sàng')).not.toBeInTheDocument();
    expect(onCopiesChanged).toHaveBeenCalledTimes(1);
  });

  // FR-31, SCR-07: khi sửa bản sao từ Hư hỏng về Sẵn sàng mà có người đang chờ, server trả RESERVED; bảng phải hiện Đã đặt trước và báo cho thủ thư biết bản sao đã được giữ.
  it('hiển thị Đã đặt trước và thông báo đã giữ cho người đang chờ khi sửa bản sao về sẵn sàng trả về RESERVED', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        createJsonResponse([
          { id: 32, barcode: 'BC32', shelfLocation: 'Kệ B1', status: 'DAMAGED' },
        ]),
      )
      .mockResolvedValueOnce(
        createJsonResponse({ id: 32, barcode: 'BC32', shelfLocation: 'Kệ B2', status: 'RESERVED' }),
      );
    globalThis.fetch = fetchMock;
    const onCopiesChanged = vi.fn();

    renderCopiesDrawer({ onCopiesChanged });

    await screen.findByText('BC32');

    fireEvent.click(screen.getByRole('button', { name: 'Sửa bản sao BC32' }));
    fireEvent.mouseDown(screen.getByLabelText('Trạng thái'));
    fireEvent.click(await screen.findByTitle('Sẵn sàng'));
    fireEvent.change(screen.getByLabelText('Vị trí kệ'), { target: { value: 'Kệ B2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    expect(fetchMock.mock.calls[1][0]).toBe('/api/copies/32');
    expect(fetchMock.mock.calls[1][1].method).toBe('PUT');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
      shelfLocation: 'Kệ B2',
      status: 'AVAILABLE',
    });

    expect(
      await screen.findByText(
        'Đã cập nhật bản sao. Bản sao đã chuyển sang Đã đặt trước cho người đang chờ.',
      ),
    ).toBeInTheDocument();

    const row = screen.getByText('BC32').closest('tr');
    expect(within(row).getByText('Kệ B2')).toBeInTheDocument();
    expect(within(row).getByText('Đã đặt trước')).toBeInTheDocument();
    expect(onCopiesChanged).toHaveBeenCalledTimes(1);
  });

  // FR-31, SCR-07: bản sao đang ở trạng thái Đã đặt trước đang giữ cho người đặt trước nên ô trạng thái phải bị khóa, chỉ sửa được kệ và PUT giữ nguyên RESERVED.
  it('khóa ô trạng thái với bản sao Đã đặt trước, chỉ cho sửa vị trí kệ và gửi lại đúng RESERVED', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        createJsonResponse([
          { id: 33, barcode: 'BC33', shelfLocation: 'Kệ C1', status: 'RESERVED' },
        ]),
      )
      .mockResolvedValueOnce(
        createJsonResponse({
          id: 33,
          barcode: 'BC33',
          shelfLocation: 'Kệ Giữ 1',
          status: 'RESERVED',
        }),
      );
    globalThis.fetch = fetchMock;
    const onCopiesChanged = vi.fn();

    renderCopiesDrawer({ onCopiesChanged });

    const initialRow = (await screen.findByText('BC33')).closest('tr');
    expect(within(initialRow).getByText('Đã đặt trước')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Sửa bản sao BC33' }));

    const statusSelect = screen.getByLabelText('Trạng thái');
    expect(statusSelect).toBeDisabled();
    const statusFormItem = statusSelect.closest('.ant-form-item');
    expect(within(statusFormItem).getByText('Đã đặt trước')).toBeInTheDocument();
    expect(
      screen.getByText('Không thể đổi tay trạng thái Đang mượn hoặc Đã đặt trước.'),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Vị trí kệ'), { target: { value: 'Kệ Giữ 1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    expect(fetchMock.mock.calls[1][0]).toBe('/api/copies/33');
    expect(fetchMock.mock.calls[1][1].method).toBe('PUT');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
      shelfLocation: 'Kệ Giữ 1',
      status: 'RESERVED',
    });

    expect(await screen.findByText('Đã cập nhật bản sao.')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByLabelText('Trạng thái')).not.toBeInTheDocument();
    });
    expect(
      screen.queryByText(
        'Đã cập nhật bản sao. Bản sao đã chuyển sang Đã đặt trước cho người đang chờ.',
      ),
    ).not.toBeInTheDocument();

    const updatedRow = screen.getByText('BC33').closest('tr');
    expect(within(updatedRow).getByText('Kệ Giữ 1')).toBeInTheDocument();
    expect(within(updatedRow).getByText('Đã đặt trước')).toBeInTheDocument();
    expect(onCopiesChanged).toHaveBeenCalledTimes(1);
  });
});
