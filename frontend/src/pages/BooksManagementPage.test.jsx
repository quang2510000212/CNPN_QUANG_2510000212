import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { AppRoutes } from '../App';
import { setForbiddenMutationHandler } from '../api/apiClient';
import { GUEST_AUTH_STATE } from '../auth/authContext';
import { AuthProvider } from '../auth/AuthProvider';
import { ApiFeedbackBridge } from '../components/ApiFeedbackBridge';
import { BookFormDrawer } from '../components/books/BookFormDrawer';
import { useBookManagement } from '../hooks/useBookManagement';
import { appTheme } from '../theme/themeConfig';
import { BooksManagementPage } from './BooksManagementPage';

function createJsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => (status === 204 ? '' : JSON.stringify(data)),
  };
}

function createPageResponse(
  items,
  { page = 0, size = 20, totalItems = items.length, totalPages } = {},
) {
  let computedTotalPages = totalPages;
  if (typeof computedTotalPages !== 'number') {
    computedTotalPages = totalItems > 0 ? Math.ceil(totalItems / size) : 0;
  }
  return createJsonResponse({
    items,
    page,
    size,
    totalItems,
    totalPages: computedTotalPages,
  });
}

const SAMPLE_BOOK = {
  id: 1,
  isbn: '9786040000011',
  title: 'Số đỏ',
  authors: [{ id: 10, name: 'Vũ Trọng Phụng' }],
  category: { id: 1, name: 'Văn học' },
  publisher: { id: 20, name: 'NXB Văn Học' },
  publishYear: 2020,
  coverUrl: null,
  totalCopies: 5,
  availableCopies: 3,
};

const SAMPLE_BOOK_DETAIL = {
  ...SAMPLE_BOOK,
  description: 'Tiểu thuyết trào phúng kinh điển',
  price: 75000,
};

const CATALOG_OPTIONS = {
  categoryOptions: {
    options: [{ value: 1, label: 'Thể loại Văn học' }],
    isLoading: false,
    error: null,
  },
  authorOptions: {
    options: [{ value: 10, label: 'Tác giả Vũ Trọng Phụng' }],
    isLoading: false,
    error: null,
  },
  publisherOptions: {
    options: [{ value: 20, label: 'NXB Văn Học' }],
    isLoading: false,
    error: null,
  },
};

function createCatalogAwareFetchMock(handleBooksRequest) {
  return vi.fn(async (url, options = {}) => {
    if (url.startsWith('/api/categories')) {
      return createPageResponse([{ id: 1, name: 'Thể loại Văn học' }]);
    }
    if (url.startsWith('/api/authors')) {
      return createPageResponse([{ id: 10, name: 'Tác giả Vũ Trọng Phụng' }]);
    }
    if (url.startsWith('/api/publishers')) {
      return createPageResponse([{ id: 20, name: 'NXB Văn Học' }]);
    }
    return handleBooksRequest(url, options);
  });
}

function renderWithProviders(ui, { permissions = ['BOOK_VIEW', 'BOOK_MANAGE'] } = {}) {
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
          <MemoryRouter initialEntries={['/quan-ly/sach']}>{ui}</MemoryRouter>
        </AuthProvider>
      </AntdApp>
    </ConfigProvider>,
  );
}

async function fillRequiredCreateBookFields() {
  fireEvent.change(screen.getByLabelText('ISBN'), { target: { value: '9786040000099' } });
  fireEvent.change(screen.getByLabelText('Tên sách'), { target: { value: 'Lão Hạc' } });

  fireEvent.mouseDown(screen.getByLabelText('Tác giả'));
  fireEvent.click(await screen.findByTitle('Tác giả Vũ Trọng Phụng'));

  fireEvent.mouseDown(screen.getByLabelText('Thể loại'));
  fireEvent.click(await screen.findByTitle('Thể loại Văn học'));

  fireEvent.mouseDown(screen.getByLabelText('Nhà xuất bản'));
  fireEvent.click(await screen.findByTitle('NXB Văn Học'));

  fireEvent.change(screen.getByLabelText('Năm xuất bản'), { target: { value: '2024' } });
  fireEvent.change(screen.getByLabelText('Giá sách (VND)'), { target: { value: '60000' } });
}

describe('BooksManagementPage và BookFormDrawer (FR-12, FR-13, SCR-07, CQ2-72, CQ2-75)', () => {
  const originalFetch = globalThis.fetch;
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    setForbiddenMutationHandler(null);
    vi.restoreAllMocks();
  });

  // FR-05, FR-12, SCR-07: thiếu quyền BOOK_VIEW vào thẳng /quan-ly/sach phải thấy 403 và không thấy menu Quản lý sách.
  it('chặn người thiếu quyền BOOK_VIEW bằng trang 403 khi vào /quan-ly/sach', () => {
    renderWithProviders(<AppRoutes />, { permissions: ['LOAN_VIEW_OWN'] });

    expect(screen.getByText('403')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Quản lý sách' })).not.toBeInTheDocument();
  });

  // FR-05, FR-12, SCR-07: người chỉ có quyền BOOK_VIEW xem được danh sách sách nhưng không thấy nút Thêm/Sửa/Xóa.
  it('chỉ có quyền BOOK_VIEW xem được bảng sách và ẩn các nút ghi dữ liệu', async () => {
    globalThis.fetch = createCatalogAwareFetchMock(async () => createPageResponse([SAMPLE_BOOK]));

    renderWithProviders(<BooksManagementPage />, { permissions: ['BOOK_VIEW'] });

    await waitFor(() => {
      expect(screen.getByText('Số đỏ')).toBeInTheDocument();
    });
    expect(screen.getByText('9786040000011')).toBeInTheDocument();
    expect(screen.getByText('Vũ Trọng Phụng')).toBeInTheDocument();
    expect(screen.getByText('Văn học')).toBeInTheDocument();
    expect(screen.getByText('NXB Văn Học')).toBeInTheDocument();
    expect(screen.getByText('2020')).toBeInTheDocument();
    expect(screen.getByText('3/5')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Chưa có ảnh bìa sách Số đỏ' })).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Bản sao sách Số đỏ' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /Thêm sách/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sửa sách Số đỏ' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xóa sách Số đỏ' })).not.toBeInTheDocument();
  });

  // FR-12, NFR-09, SCR-07: hiển thị câu rỗng "Không có sách phù hợp" khi danh sách trống.
  it('hiển thị trạng thái rỗng "Không có sách phù hợp" khi không có kết quả', async () => {
    globalThis.fetch = createCatalogAwareFetchMock(async () => createPageResponse([]));

    renderWithProviders(<BooksManagementPage />);

    await waitFor(() => {
      expect(screen.getByText('Không có sách phù hợp')).toBeInTheDocument();
    });
  });

  // FR-04, FR-12: khi API tải danh sách sách trả 403 thì hiển thị trang 403 qua ApiErrorState.
  it('hiển thị trang 403 khi API tải danh sách sách trả mã 403', async () => {
    globalThis.fetch = createCatalogAwareFetchMock(async () =>
      createJsonResponse({ status: 403, code: 'FORBIDDEN', message: 'Thiếu quyền' }, 403),
    );

    renderWithProviders(<BooksManagementPage />);

    await waitFor(() => {
      expect(screen.getByText('403')).toBeInTheDocument();
    });
  });

  // FR-12, NFR-09: khi tải danh sách lỗi hiển thị thông báo lỗi kèm nút Thử lại.
  it('hiển thị trạng thái lỗi kèm Thử lại khi tải danh sách sách thất bại', async () => {
    let bookAttempt = 0;
    globalThis.fetch = createCatalogAwareFetchMock(async () => {
      bookAttempt += 1;
      if (bookAttempt === 1) {
        return createJsonResponse(
          { status: 500, code: 'INTERNAL_ERROR', message: 'Lỗi máy chủ' },
          500,
        );
      }
      return createPageResponse([SAMPLE_BOOK]);
    });

    renderWithProviders(<BooksManagementPage />);

    await waitFor(() => {
      expect(screen.getByText('Không thể tải danh sách sách')).toBeInTheDocument();
    });
    expect(screen.getByText('Lỗi máy chủ')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));

    await waitFor(() => {
      expect(screen.getByText('Số đỏ')).toBeInTheDocument();
    });
  });

  // FR-12, SCR-07: gõ từ khóa không gọi API theo từng phím; bấm Tìm kiếm hoặc đổi bộ lọc thì về trang 1.
  it('không gọi API theo từng phím ở ô từ khóa và đổi bộ lọc luôn về trang 1', async () => {
    const bookUrls = [];
    globalThis.fetch = createCatalogAwareFetchMock(async (url) => {
      bookUrls.push(url);
      if (url.includes('page=1')) {
        return createPageResponse([{ ...SAMPLE_BOOK, id: 21, title: 'Tắt đèn' }], {
          page: 1,
          size: 20,
          totalItems: 21,
          totalPages: 2,
        });
      }
      return createPageResponse([SAMPLE_BOOK], {
        page: 0,
        size: 20,
        totalItems: 21,
        totalPages: 2,
      });
    });

    renderWithProviders(<BooksManagementPage />);

    await waitFor(() => {
      expect(screen.getByText('Số đỏ')).toBeInTheDocument();
    });

    // Sang trang 2 trước khi lọc.
    fireEvent.click(screen.getByTitle('2'));
    await waitFor(() => {
      expect(screen.getByText('Tắt đèn')).toBeInTheDocument();
    });
    expect(bookUrls).toHaveLength(2);

    // Gõ từ khóa không gọi thêm API nào.
    const keywordInput = screen.getByLabelText('Từ khóa tìm kiếm sách');
    fireEvent.change(keywordInput, { target: { value: 'S' } });
    fireEvent.change(keywordInput, { target: { value: 'Số đỏ' } });
    expect(bookUrls).toHaveLength(2);

    // Bấm Tìm kiếm: gọi API với q và page=0.
    fireEvent.click(screen.getByRole('button', { name: /Tìm kiếm/i }));
    await waitFor(() => {
      expect(bookUrls).toHaveLength(3);
    });
    expect(bookUrls[2]).toContain('page=0');
    expect(bookUrls[2]).toContain('q=');

    // Tích "Chỉ còn sách": gọi API với available=true và page=0.
    fireEvent.click(screen.getByRole('checkbox', { name: 'Chỉ còn sách' }));
    await waitFor(() => {
      expect(bookUrls).toHaveLength(4);
    });
    expect(bookUrls[3]).toContain('available=true');
    expect(bookUrls[3]).toContain('page=0');
  });

  // FR-12: phản hồi danh sách sách cũ về muộn không được ghi đè phản hồi mới hơn.
  it('không ghi đè danh sách sách mới khi phản hồi cũ về muộn', async () => {
    let resolvePage2;
    let resolvePage3;
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        createPageResponse([{ ...SAMPLE_BOOK, id: 1, title: 'Trang 1' }], {
          page: 0,
          size: 20,
          totalItems: 45,
          totalPages: 3,
        }),
      )
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolvePage2 = resolve;
        }),
      )
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolvePage3 = resolve;
        }),
      );
    globalThis.fetch = fetchMock;

    const { result } = renderHook(() => useBookManagement());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    act(() => {
      result.current.changePage(1, 20);
    });
    act(() => {
      result.current.changePage(2, 20);
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    await act(async () => {
      resolvePage3(
        createPageResponse([{ ...SAMPLE_BOOK, id: 41, title: 'Trang 3' }], {
          page: 2,
          size: 20,
          totalItems: 45,
          totalPages: 3,
        }),
      );
    });

    await waitFor(() => {
      expect(result.current.items[0].title).toBe('Trang 3');
    });

    await act(async () => {
      resolvePage2(
        createPageResponse([{ ...SAMPLE_BOOK, id: 21, title: 'Trang 2 cũ' }], {
          page: 1,
          size: 20,
          totalItems: 45,
          totalPages: 3,
        }),
      );
    });

    expect(result.current.items[0].title).toBe('Trang 3');
    expect(result.current.page).toBe(2);
  });

  // FR-12, SCR-07: mở Drawer sửa khi GET /api/books/{id} lỗi phải hiện lỗi và vô hiệu nút Lưu.
  it('không cho lưu khi tải chi tiết sách để sửa thất bại', async () => {
    globalThis.fetch = createCatalogAwareFetchMock(async (url) => {
      if (url === '/api/books/1') {
        return createJsonResponse(
          { status: 500, code: 'INTERNAL_ERROR', message: 'Không tải được chi tiết sách' },
          500,
        );
      }
      return createPageResponse([SAMPLE_BOOK]);
    });

    renderWithProviders(<BooksManagementPage />);

    await waitFor(() => {
      expect(screen.getByText('Số đỏ')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Sửa sách Số đỏ' }));

    await waitFor(() => {
      expect(screen.getByText('Không thể tải chi tiết đầu sách')).toBeInTheDocument();
    });
    expect(screen.getByText('Không tải được chi tiết sách')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled();
  });

  // FR-12, SCR-07: mở Drawer sửa gọi GET /api/books/{id} lấy đủ mô tả và giá, PUT gửi đầy đủ mọi trường (mô tả trống gửi null).
  it('lấy chi tiết GET /api/books/{id} khi sửa và gửi PUT đầy đủ mọi trường', async () => {
    let putRequestBody = null;
    let putUrl = null;
    let listCalls = 0;

    globalThis.fetch = createCatalogAwareFetchMock(async (url, options) => {
      if (url === '/api/books/1' && (!options.method || options.method === 'GET')) {
        return createJsonResponse(SAMPLE_BOOK_DETAIL);
      }
      if (url === '/api/books/1' && options.method === 'PUT') {
        putUrl = url;
        putRequestBody = JSON.parse(options.body);
        return createJsonResponse({ ...SAMPLE_BOOK_DETAIL, ...putRequestBody });
      }
      listCalls += 1;
      return createPageResponse([
        listCalls > 1 ? { ...SAMPLE_BOOK, title: 'Số đỏ (tái bản)' } : SAMPLE_BOOK,
      ]);
    });

    renderWithProviders(<BooksManagementPage />);

    await waitFor(() => {
      expect(screen.getByText('Số đỏ')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Sửa sách Số đỏ' }));

    await waitFor(() => {
      expect(screen.getByLabelText('Mô tả')).toHaveValue('Tiểu thuyết trào phúng kinh điển');
    });
    expect(screen.getByLabelText('Giá sách (VND)')).toHaveValue('75.000');

    fireEvent.change(screen.getByLabelText('Tên sách'), { target: { value: 'Số đỏ (tái bản)' } });
    fireEvent.change(screen.getByLabelText('Mô tả'), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => {
      expect(screen.getByText('Số đỏ (tái bản)')).toBeInTheDocument();
    });
    expect(putUrl).toBe('/api/books/1');
    expect(putRequestBody).toEqual({
      isbn: '9786040000011',
      title: 'Số đỏ (tái bản)',
      authorIds: [10],
      categoryId: 1,
      publisherId: 20,
      publishYear: 2020,
      price: 75000,
      description: null,
    });
  });

  // FR-12, CH-04, SCR-07: giá sách bắt buộc là số nguyên dương lớn hơn 0, hiện đúng câu "Giá sách phải lớn hơn 0".
  it('chặn lưu khi giá sách bằng 0 hoặc không phải số nguyên dương', async () => {
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock;

    renderWithProviders(
      <BookFormDrawer {...CATALOG_OPTIONS} onSaved={vi.fn()} onClose={vi.fn()} />,
    );

    await fillRequiredCreateBookFields();
    const priceInput = screen.getByLabelText('Giá sách (VND)');
    const saveButton = screen.getByRole('button', { name: 'Lưu' });

    fireEvent.change(priceInput, { target: { value: '0' } });
    fireEvent.click(saveButton);
    await waitFor(() => {
      expect(screen.getByText('Giá sách phải lớn hơn 0')).toBeInTheDocument();
    });

    fireEvent.change(priceInput, { target: { value: '12.5' } });
    fireEvent.click(saveButton);
    await waitFor(() => {
      expect(screen.getByText('Giá sách phải lớn hơn 0')).toBeInTheDocument();
    });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  // FR-12, SCR-07: lỗi 409 trùng ISBN hiện dưới trường ISBN và chặn bấm Lưu hai lần khi đang gửi.
  it('hiển thị lỗi 409 dưới trường ISBN và chặn bấm Lưu hai lần khi đang gửi', async () => {
    let resolveCreate;
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        createJsonResponse(
          { status: 409, code: 'CONFLICT', message: 'ISBN đã tồn tại', errors: [] },
          409,
        ),
      )
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveCreate = resolve;
        }),
      );
    globalThis.fetch = fetchMock;
    const onSaved = vi.fn();
    const onClose = vi.fn();

    renderWithProviders(
      <BookFormDrawer {...CATALOG_OPTIONS} onSaved={onSaved} onClose={onClose} />,
    );

    await fillRequiredCreateBookFields();
    const saveButton = screen.getByRole('button', { name: 'Lưu' });

    fireEvent.click(saveButton);
    await waitFor(() => {
      expect(screen.getByText('ISBN đã tồn tại')).toBeInTheDocument();
    });
    expect(onClose).not.toHaveBeenCalled();

    // Đổi ISBN rồi bấm đúp Lưu: chỉ gửi đúng một POST.
    fireEvent.change(screen.getByLabelText('ISBN'), { target: { value: '9786040000100' } });
    fireEvent.click(saveButton);
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    expect(saveButton).toBeDisabled();

    resolveCreate(createJsonResponse({ ...SAMPLE_BOOK_DETAIL, id: 99 }, 201));

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  // FR-13, SCR-07: chỉ nhận ảnh JPG/PNG tối đa 2 MB, báo lỗi sớm khi chọn sai, xem trước và thu hồi object URL.
  it('báo lỗi sớm khi chọn ảnh sai định dạng hoặc quá 2 MB, có xem trước và thu hồi object URL', () => {
    const createObjectUrlMock = vi
      .fn()
      .mockReturnValueOnce('blob:preview-1')
      .mockReturnValueOnce('blob:preview-2');
    const revokeObjectUrlMock = vi.fn();
    URL.createObjectURL = createObjectUrlMock;
    URL.revokeObjectURL = revokeObjectUrlMock;

    const { unmount } = renderWithProviders(
      <BookFormDrawer {...CATALOG_OPTIONS} onSaved={vi.fn()} onClose={vi.fn()} />,
    );

    const fileInput = screen.getByLabelText(/^Ảnh bìa/);

    // Sai định dạng (PDF) -> báo lỗi sớm, không tạo preview.
    const pdfFile = new File(['pdf'], 'book.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [pdfFile] } });
    expect(screen.getByText('Chỉ chấp nhận ảnh định dạng JPG hoặc PNG.')).toBeInTheDocument();
    expect(createObjectUrlMock).not.toHaveBeenCalled();

    // Quá 2 MB -> báo lỗi sớm.
    const hugePng = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'big.png', {
      type: 'image/png',
    });
    fireEvent.change(fileInput, { target: { files: [hugePng] } });
    expect(screen.getByText('Kích thước ảnh bìa tối đa 2 MB.')).toBeInTheDocument();

    // Ảnh hợp lệ -> hiện xem trước; đổi ảnh khác -> thu hồi URL cũ; đóng Drawer -> thu hồi URL hiện tại.
    const firstJpg = new File(['img1'], 'cover1.jpg', { type: 'image/jpeg' });
    fireEvent.change(fileInput, { target: { files: [firstJpg] } });
    expect(screen.getByRole('img', { name: 'Bìa sách sách mới' })).toHaveAttribute(
      'src',
      'blob:preview-1',
    );

    const secondPng = new File(['img2'], 'cover2.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [secondPng] } });
    expect(revokeObjectUrlMock).toHaveBeenCalledWith('blob:preview-1');
    expect(screen.getByRole('img', { name: 'Bìa sách sách mới' })).toHaveAttribute(
      'src',
      'blob:preview-2',
    );

    unmount();
    expect(revokeObjectUrlMock).toHaveBeenCalledWith('blob:preview-2');
  });

  // FR-12, FR-13, SCR-07: lưu sách xong mới tải ảnh; khi ảnh lỗi giữ Drawer mở, báo rõ và bấm Lưu lại gọi PUT đúng sách đó chứ không POST tạo trùng.
  it('không tạo trùng sách khi tải ảnh lỗi rồi bấm Lưu lại mà gọi PUT cập nhật đúng sách đã lưu', async () => {
    URL.createObjectURL = vi.fn().mockReturnValue('blob:cover-ok');
    URL.revokeObjectURL = vi.fn();

    const calls = [];
    let coverAttempt = 0;
    globalThis.fetch = vi.fn(async (url, options = {}) => {
      calls.push({ url, method: options.method || 'GET', body: options.body });
      if (url === '/api/books' && options.method === 'POST') {
        return createJsonResponse({ ...SAMPLE_BOOK_DETAIL, id: 55 }, 201);
      }
      if (url === '/api/books/55' && options.method === 'PUT') {
        return createJsonResponse({ ...SAMPLE_BOOK_DETAIL, id: 55 }, 200);
      }
      if (url === '/api/books/55/cover' && options.method === 'PUT') {
        coverAttempt += 1;
        if (coverAttempt === 1) {
          return createJsonResponse(
            { status: 500, code: 'INTERNAL_ERROR', message: 'Lưu ảnh thất bại' },
            500,
          );
        }
        return createJsonResponse(undefined, 204);
      }
      return createJsonResponse({});
    });

    const onSaved = vi.fn();
    const onClose = vi.fn();
    renderWithProviders(
      <BookFormDrawer {...CATALOG_OPTIONS} onSaved={onSaved} onClose={onClose} />,
    );

    await fillRequiredCreateBookFields();
    const coverFile = new File(['img'], 'cover.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText(/^Ảnh bìa/), { target: { files: [coverFile] } });

    const saveButton = screen.getByRole('button', { name: 'Lưu' });

    // Lần 1: POST tạo sách thành công (id=55), PUT cover thất bại -> giữ Drawer mở, báo rõ sách đã lưu nhưng ảnh chưa.
    fireEvent.click(saveButton);
    await waitFor(() => {
      expect(
        screen.getByText(/Đầu sách đã được lưu, nhưng tải ảnh bìa chưa thành công/i),
      ).toBeInTheDocument();
    });
    expect(onClose).not.toHaveBeenCalled();
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(calls.map((call) => `${call.method} ${call.url}`)).toEqual([
      'POST /api/books',
      'PUT /api/books/55/cover',
    ]);
    expect(calls[1].body).toBeInstanceOf(FormData);
    expect(calls[1].body.get('file')).toBe(coverFile);

    // Lần 2: bấm Lưu lại phải gọi PUT /api/books/55 (không POST lại) rồi PUT /api/books/55/cover thành công.
    fireEvent.click(saveButton);
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
    expect(onSaved).toHaveBeenCalledTimes(2);
    expect(calls.map((call) => `${call.method} ${call.url}`)).toEqual([
      'POST /api/books',
      'PUT /api/books/55/cover',
      'PUT /api/books/55',
      'PUT /api/books/55/cover',
    ]);
  });

  // FR-12, SCR-07: xóa sách đang có lịch sử/bản sao mượn (409) hiện đúng message từ server.
  it('hiển thị thông báo lỗi 409 từ server khi xóa sách không được phép xóa', async () => {
    globalThis.fetch = createCatalogAwareFetchMock(async (url, options) => {
      if (url === '/api/books/1' && options.method === 'DELETE') {
        return createJsonResponse(
          {
            status: 409,
            code: 'CONFLICT',
            message: 'Không xóa được sách đã có lịch sử mượn',
          },
          409,
        );
      }
      return createPageResponse([SAMPLE_BOOK]);
    });

    renderWithProviders(<BooksManagementPage />);

    await waitFor(() => {
      expect(screen.getByText('Số đỏ')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Xóa sách Số đỏ' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Xóa' }));

    await waitFor(() => {
      expect(screen.getByText('Không xóa được sách đã có lịch sử mượn')).toBeInTheDocument();
    });
    expect(screen.getByText('Số đỏ')).toBeInTheDocument();
  });

  // FR-12: xóa dòng cuối cùng của trang cuối phải tự động lùi về trang trước đó.
  it('lùi một trang khi xóa dòng cuối cùng của trang cuối', async () => {
    const bookRequests = [];
    globalThis.fetch = createCatalogAwareFetchMock(async (url, options) => {
      bookRequests.push(`${options.method || 'GET'} ${url}`);
      if (url === '/api/books/21' && options.method === 'DELETE') {
        return createJsonResponse(undefined, 204);
      }
      if (url.includes('page=1')) {
        return createPageResponse([{ ...SAMPLE_BOOK, id: 21, title: 'Chí Phèo' }], {
          page: 1,
          size: 20,
          totalItems: 21,
          totalPages: 2,
        });
      }
      return createPageResponse([SAMPLE_BOOK], {
        page: 0,
        size: 20,
        totalItems: bookRequests.includes('DELETE /api/books/21') ? 20 : 21,
        totalPages: bookRequests.includes('DELETE /api/books/21') ? 1 : 2,
      });
    });

    renderWithProviders(<BooksManagementPage />);

    await waitFor(() => {
      expect(screen.getByText('Số đỏ')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTitle('2'));
    await waitFor(() => {
      expect(screen.getByText('Chí Phèo')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Xóa sách Chí Phèo' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Xóa' }));

    await waitFor(() => {
      expect(screen.getByText('Số đỏ')).toBeInTheDocument();
    });
    expect(bookRequests).toContain('DELETE /api/books/21');
    expect(bookRequests[bookRequests.length - 1]).toBe('GET /api/books?page=0&size=20');
  });

  // FR-14, SCR-07, CQ2-77: thêm bản sao trong Drawer bản sao phải tải lại bảng sách để cập nhật cột Còn/Tổng.
  it('tải lại bảng sách để cập nhật Còn/Tổng sau khi thêm bản sao', async () => {
    let bookLoadCount = 0;
    globalThis.fetch = createCatalogAwareFetchMock(async (url, options = {}) => {
      if (url.startsWith('/api/books/1/copies') && options.method === 'POST') {
        return createJsonResponse(
          { id: 101, barcode: 'BC-NEW', shelfLocation: 'Kệ B2', status: 'AVAILABLE' },
          201,
        );
      }
      if (url === '/api/books/1/copies') {
        return createJsonResponse([]);
      }
      bookLoadCount += 1;
      const updatedBook =
        bookLoadCount > 1 ? { ...SAMPLE_BOOK, availableCopies: 4, totalCopies: 6 } : SAMPLE_BOOK;
      return createPageResponse([updatedBook]);
    });

    renderWithProviders(<BooksManagementPage />);

    await waitFor(() => {
      expect(screen.getByText('3/5')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Bản sao sách Số đỏ' }));
    await waitFor(() => {
      expect(screen.getByText('Chưa có bản sao nào.')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Thêm bản sao/i }));
    fireEvent.change(screen.getByLabelText('Mã vạch'), { target: { value: 'BC-NEW' } });
    fireEvent.change(screen.getByLabelText('Vị trí kệ'), { target: { value: 'Kệ B2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => {
      expect(screen.getByText('4/6')).toBeInTheDocument();
    });
  });

  // FR-12, NFR-09: khi useCatalogOptions tải danh mục lỗi thì trang sách hiện cảnh báo kèm nút Thử lại.
  it('hiển thị lỗi kèm nút Thử lại trên trang sách khi tải danh mục thất bại', async () => {
    let categoryAttempt = 0;
    globalThis.fetch = vi.fn(async (url) => {
      if (url.startsWith('/api/categories')) {
        categoryAttempt += 1;
        if (categoryAttempt === 1) {
          return createJsonResponse(
            { status: 500, code: 'INTERNAL_ERROR', message: 'Lỗi tải thể loại' },
            500,
          );
        }
        return createPageResponse([{ id: 1, name: 'Thể loại Văn học' }]);
      }
      if (url.startsWith('/api/authors')) {
        return createPageResponse([{ id: 10, name: 'Tác giả Vũ Trọng Phụng' }]);
      }
      if (url.startsWith('/api/publishers')) {
        return createPageResponse([{ id: 20, name: 'NXB Văn Học' }]);
      }
      return createPageResponse([SAMPLE_BOOK]);
    });

    renderWithProviders(<BooksManagementPage />);

    await waitFor(() => {
      expect(screen.getByText('Không thể tải danh mục (thể loại)')).toBeInTheDocument();
    });
    expect(screen.getByText('Lỗi tải thể loại')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));

    await waitFor(() => {
      expect(screen.queryByText('Không thể tải danh mục (thể loại)')).not.toBeInTheDocument();
    });
    expect(categoryAttempt).toBe(2);
  });

  // FR-12, NFR-09: trong Drawer đầu sách, nếu tải danh mục lỗi phải hiện cảnh báo và gọi reload khi bấm Thử lại.
  it('hiển thị lỗi tải danh mục kèm nút Thử lại trong Drawer đầu sách', () => {
    const reloadAuthors = vi.fn();
    renderWithProviders(
      <BookFormDrawer
        categoryOptions={{ ...CATALOG_OPTIONS.categoryOptions, reload: vi.fn() }}
        authorOptions={{
          options: [],
          isLoading: false,
          error: { message: 'Không tải được tác giả' },
          reload: reloadAuthors,
        }}
        publisherOptions={{ ...CATALOG_OPTIONS.publisherOptions, reload: vi.fn() }}
        onSaved={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText('Không thể tải danh mục (tác giả)')).toBeInTheDocument();
    expect(screen.getByText('Không tải được tác giả')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(reloadAuthors).toHaveBeenCalledTimes(1);
  });

  // FR-05, FR-18, FR-19, SCR-07: nút Import Excel, Tải file mẫu, Xuất Excel chỉ hiện theo quyền BOOK_IMPORT, độc lập với BOOK_MANAGE.
  it('ẩn các nút Excel khi chỉ có BOOK_MANAGE và hiện đủ khi có BOOK_IMPORT', async () => {
    globalThis.fetch = createCatalogAwareFetchMock(async () => createPageResponse([SAMPLE_BOOK]));

    const { unmount } = renderWithProviders(<BooksManagementPage />, {
      permissions: ['BOOK_VIEW', 'BOOK_MANAGE'],
    });
    await waitFor(() => {
      expect(screen.getByText('Số đỏ')).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /Import Excel/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tải file mẫu/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Xuất Excel/i })).not.toBeInTheDocument();
    unmount();

    renderWithProviders(<BooksManagementPage />, {
      permissions: ['BOOK_VIEW', 'BOOK_IMPORT'],
    });
    await waitFor(() => {
      expect(screen.getByText('Số đỏ')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Import Excel/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Tải file mẫu/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Xuất Excel/i })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /Thêm sách/i })).not.toBeInTheDocument();
  });

  // FR-19, SCR-07: Xuất Excel gửi đúng bộ lọc đang áp dụng (không lấy từ khóa đang gõ dở), bỏ page/size.
  it('Xuất Excel gửi đúng bộ lọc đang áp dụng, bỏ giá trị gõ dở và bỏ page/size', async () => {
    URL.createObjectURL = vi.fn().mockReturnValue('blob:export');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    let exportedUrl = null;
    globalThis.fetch = createCatalogAwareFetchMock(async (url) => {
      if (url.startsWith('/api/books/export')) {
        exportedUrl = url;
        return {
          ok: true,
          status: 200,
          headers: new Headers({ 'content-disposition': 'attachment; filename="books.xlsx"' }),
          blob: async () => new Blob(['xlsx']),
          text: async () => '',
        };
      }
      if (url.includes('page=1')) {
        return createPageResponse([{ ...SAMPLE_BOOK, id: 21, title: 'Tắt đèn' }], {
          page: 1,
          size: 20,
          totalItems: 21,
          totalPages: 2,
        });
      }
      return createPageResponse([SAMPLE_BOOK], {
        page: 0,
        size: 20,
        totalItems: 21,
        totalPages: 2,
      });
    });

    renderWithProviders(<BooksManagementPage />, {
      permissions: ['BOOK_VIEW', 'BOOK_IMPORT'],
    });
    await waitFor(() => {
      expect(screen.getByText('Số đỏ')).toBeInTheDocument();
    });

    // Áp dụng lọc "Chỉ còn sách", chuyển sang trang 2, rồi gõ dở ô từ khóa (chưa bấm Tìm kiếm).
    fireEvent.click(screen.getByRole('checkbox', { name: 'Chỉ còn sách' }));
    await waitFor(() => {
      expect(screen.getByTitle('2')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTitle('2'));
    await waitFor(() => {
      expect(screen.getByText('Tắt đèn')).toBeInTheDocument();
    });
    fireEvent.change(screen.getByLabelText('Từ khóa tìm kiếm sách'), {
      target: { value: 'chưa tìm' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Xuất Excel/i }));

    await waitFor(() => {
      expect(exportedUrl).not.toBeNull();
    });
    expect(exportedUrl).toBe('/api/books/export?available=true');
  });

  // FR-18, SCR-07: Tải file mẫu gọi GET /api/books/import-template và Import thành công tải lại bảng sách.
  it('tải file mẫu đúng API và tải lại bảng sách sau khi import thành công', async () => {
    URL.createObjectURL = vi.fn().mockReturnValue('blob:tpl');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    let templateCalled = false;
    let bookLoads = 0;
    globalThis.fetch = createCatalogAwareFetchMock(async (url, options = {}) => {
      if (url === '/api/books/import-template') {
        templateCalled = true;
        return {
          ok: true,
          status: 200,
          headers: new Headers({ 'content-disposition': 'attachment; filename="template.xlsx"' }),
          blob: async () => new Blob(['tpl']),
          text: async () => '',
        };
      }
      if (url === '/api/books/import' && options.method === 'POST') {
        return createJsonResponse({ importedRows: 1, skippedRows: 0, errors: [] });
      }
      bookLoads += 1;
      const importedBook = { ...SAMPLE_BOOK, id: 2, title: 'Sách mới import' };
      const items = bookLoads > 1 ? [SAMPLE_BOOK, importedBook] : [SAMPLE_BOOK];
      return createPageResponse(items);
    });

    renderWithProviders(<BooksManagementPage />, {
      permissions: ['BOOK_VIEW', 'BOOK_IMPORT'],
    });
    await waitFor(() => {
      expect(screen.getByText('Số đỏ')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Tải file mẫu/i }));
    await waitFor(() => {
      expect(templateCalled).toBe(true);
    });

    fireEvent.click(screen.getByRole('button', { name: /Import Excel/i }));
    const file = new File(['xlsx'], 'books.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    fireEvent.change(screen.getByLabelText(/^File Excel/), { target: { files: [file] } });
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));

    await waitFor(() => {
      expect(screen.getByText('Sách mới import')).toBeInTheDocument();
    });
  });
});
