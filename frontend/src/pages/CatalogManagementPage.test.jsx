import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { AppRoutes } from '../App';
import { setForbiddenMutationHandler } from '../api/apiClient';
import { CATALOG_KINDS } from '../api/catalogApi';
import { GUEST_AUTH_STATE } from '../auth/authContext';
import { AuthProvider } from '../auth/AuthProvider';
import { ApiFeedbackBridge } from '../components/ApiFeedbackBridge';
import { useCatalogList } from '../hooks/useCatalogList';
import { appTheme } from '../theme/themeConfig';
import { CatalogManagementPage } from './CatalogManagementPage';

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

function renderCatalogPage(permissions = ['BOOK_MANAGE']) {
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
          <MemoryRouter initialEntries={['/quan-ly/danh-muc']}>
            <CatalogManagementPage />
          </MemoryRouter>
        </AuthProvider>
      </AntdApp>
    </ConfigProvider>,
  );
}

function renderAppAtCatalogRoute(permissions) {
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
          <MemoryRouter initialEntries={['/quan-ly/danh-muc']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </AntdApp>
    </ConfigProvider>,
  );
}

const SINGLE_CATEGORY = [{ id: 1, name: 'Văn học', description: 'Sách văn học' }];

describe('CatalogManagementPage (FR-11, SCR-08, CQ2-70)', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    setForbiddenMutationHandler(null);
    vi.restoreAllMocks();
  });

  // FR-05, FR-11, SCR-08: người thiếu quyền BOOK_MANAGE vào thẳng /quan-ly/danh-muc phải thấy trang 403 và không thấy mục Danh mục.
  it('chặn người thiếu quyền BOOK_MANAGE bằng trang 403 khi vào /quan-ly/danh-muc', () => {
    renderAppAtCatalogRoute(['BOOK_VIEW']);

    expect(screen.getByText('403')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Danh mục' })).not.toBeInTheDocument();
  });

  // FR-05, FR-11, SCR-08: người có quyền BOOK_MANAGE thấy mục Danh mục và truy cập được trang /quan-ly/danh-muc.
  it('cho phép người có quyền BOOK_MANAGE vào /quan-ly/danh-muc và hiện mục Danh mục', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(createPageResponse(SINGLE_CATEGORY));

    renderAppAtCatalogRoute(['BOOK_MANAGE']);

    expect(screen.getByRole('link', { name: 'Danh mục' })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText('Văn học')).toBeInTheDocument();
    });
  });

  // FR-11, NFR-09, SCR-08: hiển thị trạng thái tải, 3 tab và bảng có nút thao tác gắn aria-label kèm tên dòng.
  it('hiển thị trạng thái tải rồi hiện bảng thể loại có aria-label kèm tên dòng', async () => {
    let resolveCategories;
    const fetchMock = vi.fn().mockReturnValueOnce(
      new Promise((resolve) => {
        resolveCategories = resolve;
      }),
    );
    globalThis.fetch = fetchMock;

    renderCatalogPage();

    expect(screen.getByRole('tab', { name: 'Thể loại' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Tác giả' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Nhà xuất bản' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument();

    resolveCategories(createPageResponse(SINGLE_CATEGORY));

    await waitFor(() => {
      expect(screen.getByText('Văn học')).toBeInTheDocument();
    });
    expect(fetchMock.mock.calls[0][0]).toBe('/api/categories?page=0&size=20');
    expect(screen.getByRole('button', { name: 'Sửa thể loại Văn học' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Xóa thể loại Văn học' })).toBeEnabled();
  });

  // FR-11, SCR-08: bảng phân trang phía server gửi đúng tham số page/size khi chuyển trang.
  it('gọi API phân trang phía server khi chuyển trang trên bảng', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        createPageResponse(SINGLE_CATEGORY, { page: 0, size: 20, totalItems: 21, totalPages: 2 }),
      )
      .mockResolvedValueOnce(
        createPageResponse([{ id: 21, name: 'Lịch sử', description: null }], {
          page: 1,
          size: 20,
          totalItems: 21,
          totalPages: 2,
        }),
      );
    globalThis.fetch = fetchMock;

    renderCatalogPage();

    await waitFor(() => {
      expect(screen.getByText('Văn học')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTitle('2'));

    await waitFor(() => {
      expect(screen.getByText('Lịch sử')).toBeInTheDocument();
    });
    expect(fetchMock.mock.calls[1][0]).toBe('/api/categories?page=1&size=20');
  });

  // FR-11, SCR-08: một component dùng chung cho 3 tab, chuyển tab gọi đúng API tác giả và nhà xuất bản kèm aria-label riêng.
  it('chuyển sang tab Tác giả và Nhà xuất bản gọi đúng API từng loại', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(createPageResponse(SINGLE_CATEGORY))
      .mockResolvedValueOnce(
        createPageResponse([{ id: 101, name: 'Nguyễn Nhật Ánh', description: 'Nhà văn' }]),
      )
      .mockResolvedValueOnce(
        createPageResponse([{ id: 201, name: 'NXB Trẻ', description: 'Nhà xuất bản' }]),
      );
    globalThis.fetch = fetchMock;

    renderCatalogPage();

    await waitFor(() => {
      expect(screen.getByText('Văn học')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: 'Tác giả' }));
    await waitFor(() => {
      expect(screen.getByText('Nguyễn Nhật Ánh')).toBeInTheDocument();
    });
    expect(fetchMock.mock.calls[1][0]).toBe('/api/authors?page=0&size=20');
    expect(screen.getByRole('button', { name: 'Sửa tác giả Nguyễn Nhật Ánh' })).toBeEnabled();

    fireEvent.click(screen.getByRole('tab', { name: 'Nhà xuất bản' }));
    await waitFor(() => {
      expect(screen.getByText('NXB Trẻ')).toBeInTheDocument();
    });
    expect(fetchMock.mock.calls[2][0]).toBe('/api/publishers?page=0&size=20');
    expect(screen.getByRole('button', { name: 'Xóa nhà xuất bản NXB Trẻ' })).toBeEnabled();
  });

  // FR-11, NFR-09, SCR-08: mỗi loại danh mục có câu trạng thái rỗng riêng khi chưa có dữ liệu.
  it('hiển thị câu trạng thái rỗng riêng cho từng loại danh mục', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(createPageResponse([]))
      .mockResolvedValueOnce(createPageResponse([]))
      .mockResolvedValueOnce(createPageResponse([]));

    renderCatalogPage();

    await waitFor(() => {
      expect(screen.getByText('Chưa có thể loại nào.')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: 'Tác giả' }));
    await waitFor(() => {
      expect(screen.getByText('Chưa có tác giả nào.')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: 'Nhà xuất bản' }));
    await waitFor(() => {
      expect(screen.getByText('Chưa có nhà xuất bản nào.')).toBeInTheDocument();
    });
  });

  // FR-11, NFR-09: hiển thị trạng thái lỗi kèm nút Thử lại và tải lại được khi bấm Thử lại.
  it('hiển thị trạng thái lỗi kèm nút Thử lại khi tải danh sách thất bại', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(
        createJsonResponse({ status: 500, code: 'INTERNAL_ERROR', message: 'Lỗi máy chủ' }, 500),
      )
      .mockResolvedValueOnce(createPageResponse(SINGLE_CATEGORY));

    renderCatalogPage();

    await waitFor(() => {
      expect(screen.getByText('Không thể tải danh sách thể loại')).toBeInTheDocument();
    });
    expect(screen.getByText('Lỗi máy chủ')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));

    await waitFor(() => {
      expect(screen.getByText('Văn học')).toBeInTheDocument();
    });
  });

  // FR-04, FR-11: khi API tải danh mục trả 403 thì ApiErrorState hiển thị trang 403 dùng chung.
  it('hiển thị trang 403 khi API tải danh mục trả mã 403', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(
        createJsonResponse({ status: 403, code: 'FORBIDDEN', message: 'Thiếu quyền' }, 403),
      );

    renderCatalogPage();

    await waitFor(() => {
      expect(screen.getByText('403')).toBeInTheDocument();
    });
  });

  // FR-11, SCR-08: chặn gửi form khi tên trống/toàn khoảng trắng, tên quá 255 ký tự hoặc mô tả quá 1000 ký tự.
  it('chặn gửi form khi tên trống, tên quá 255 ký tự hoặc mô tả quá 1000 ký tự', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(createPageResponse(SINGLE_CATEGORY));
    globalThis.fetch = fetchMock;

    renderCatalogPage();

    await waitFor(() => {
      expect(screen.getByText('Văn học')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Thêm thể loại/i }));

    const nameInput = screen.getByLabelText('Tên thể loại');
    const descriptionInput = screen.getByLabelText('Mô tả');
    const saveButton = screen.getByRole('button', { name: 'Lưu' });

    fireEvent.change(nameInput, { target: { value: '   ' } });
    fireEvent.click(saveButton);
    await waitFor(() => {
      expect(screen.getByText('Vui lòng nhập tên thể loại.')).toBeInTheDocument();
    });

    fireEvent.change(nameInput, { target: { value: 'a'.repeat(256) } });
    fireEvent.click(saveButton);
    await waitFor(() => {
      expect(screen.getByText('Tên thể loại tối đa 255 ký tự.')).toBeInTheDocument();
    });

    fireEvent.change(nameInput, { target: { value: 'Khoa học' } });
    fireEvent.change(descriptionInput, { target: { value: 'b'.repeat(1001) } });
    fireEvent.click(saveButton);
    await waitFor(() => {
      expect(screen.getByText('Mô tả tối đa 1000 ký tự.')).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  // FR-11, SCR-08: 409 trùng tên hiện dưới trường tên và errors[].field hiện dưới đúng trường, giữ dữ liệu đang nhập.
  it('hiển thị lỗi 409 dưới trường tên và errors[].field dưới đúng trường, giữ dữ liệu đang nhập', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(createPageResponse(SINGLE_CATEGORY))
      .mockResolvedValueOnce(
        createJsonResponse(
          { status: 409, code: 'CONFLICT', message: 'Tên thể loại đã tồn tại', errors: [] },
          409,
        ),
      )
      .mockResolvedValueOnce(
        createJsonResponse(
          {
            status: 400,
            code: 'VALIDATION_ERROR',
            message: 'Dữ liệu không hợp lệ',
            errors: [
              { field: 'name', code: 'INVALID_NAME', message: 'Tên bị máy chủ từ chối' },
              {
                field: 'description',
                code: 'INVALID_DESCRIPTION',
                message: 'Mô tả bị máy chủ từ chối',
              },
            ],
          },
          400,
        ),
      );
    globalThis.fetch = fetchMock;

    renderCatalogPage();

    await waitFor(() => {
      expect(screen.getByText('Văn học')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Thêm thể loại/i }));

    const nameInput = screen.getByLabelText('Tên thể loại');
    const descriptionInput = screen.getByLabelText('Mô tả');
    const saveButton = screen.getByRole('button', { name: 'Lưu' });

    fireEvent.change(nameInput, { target: { value: 'Văn học' } });
    fireEvent.change(descriptionInput, { target: { value: 'Mô tả giữ lại' } });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(screen.getByText('Tên thể loại đã tồn tại')).toBeInTheDocument();
    });
    expect(nameInput).toHaveValue('Văn học');
    expect(descriptionInput).toHaveValue('Mô tả giữ lại');

    fireEvent.change(nameInput, { target: { value: 'Khoa học ứng dụng' } });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(screen.getByText('Tên bị máy chủ từ chối')).toBeInTheDocument();
      expect(screen.getByText('Mô tả bị máy chủ từ chối')).toBeInTheDocument();
    });
    expect(nameInput).toHaveValue('Khoa học ứng dụng');
    expect(descriptionInput).toHaveValue('Mô tả giữ lại');
  });

  // FR-11, SCR-08: chặn bấm Lưu hai lần khi đang gửi POST, gửi null cho mô tả trống và đóng modal sau khi lưu.
  it('chặn bấm Lưu hai lần và gửi null khi mô tả trống khi thêm mới', async () => {
    let resolveCreate;
    const createPromise = new Promise((resolve) => {
      resolveCreate = resolve;
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(createPageResponse(SINGLE_CATEGORY))
      .mockReturnValueOnce(createPromise)
      .mockResolvedValueOnce(
        createPageResponse([...SINGLE_CATEGORY, { id: 3, name: 'Lịch sử', description: null }]),
      );
    globalThis.fetch = fetchMock;

    renderCatalogPage();

    await waitFor(() => {
      expect(screen.getByText('Văn học')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Thêm thể loại/i }));

    const nameInput = screen.getByLabelText('Tên thể loại');
    const saveButton = screen.getByRole('button', { name: 'Lưu' });

    fireEvent.change(nameInput, { target: { value: '  Lịch sử  ' } });
    fireEvent.click(saveButton);
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    expect(saveButton).toBeDisabled();

    resolveCreate(createJsonResponse({ id: 3, name: 'Lịch sử', description: null }, 201));

    await waitFor(() => {
      expect(screen.getByText('Lịch sử')).toBeInTheDocument();
    });
    expect(screen.queryByLabelText('Tên thể loại')).not.toBeInTheDocument();
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
      name: 'Lịch sử',
      description: null,
    });
  });

  // FR-11, SCR-08: sửa danh mục gửi PUT đầy đủ trường và tải lại danh sách sau khi lưu.
  it('sửa danh mục gửi PUT đầy đủ trường và tải lại bảng', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(createPageResponse(SINGLE_CATEGORY))
      .mockResolvedValueOnce(
        createJsonResponse({ id: 1, name: 'Văn học Việt Nam', description: 'Sách văn học' }),
      )
      .mockResolvedValueOnce(
        createPageResponse([{ id: 1, name: 'Văn học Việt Nam', description: 'Sách văn học' }]),
      );
    globalThis.fetch = fetchMock;

    renderCatalogPage();

    await waitFor(() => {
      expect(screen.getByText('Văn học')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Sửa thể loại Văn học' }));

    const nameInput = screen.getByLabelText('Tên thể loại');
    expect(nameInput).toHaveValue('Văn học');

    fireEvent.change(nameInput, { target: { value: 'Văn học Việt Nam' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => {
      expect(screen.getByText('Văn học Việt Nam')).toBeInTheDocument();
    });
    expect(fetchMock.mock.calls[1][0]).toBe('/api/categories/1');
    expect(fetchMock.mock.calls[1][1].method).toBe('PUT');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
      name: 'Văn học Việt Nam',
      description: 'Sách văn học',
    });
  });

  // FR-04, FR-11: khi ghi dữ liệu nhận 403 thì chỉ hiện một thông báo chung, không báo trùng lần hai.
  it('không báo thông báo trùng lần hai khi lưu danh mục nhận mã 403', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(createPageResponse(SINGLE_CATEGORY))
      .mockResolvedValueOnce(
        createJsonResponse(
          { status: 403, code: 'FORBIDDEN', message: 'Bạn không có quyền sửa danh mục.' },
          403,
        ),
      );

    renderCatalogPage();

    await waitFor(() => {
      expect(screen.getByText('Văn học')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Sửa thể loại Văn học' }));
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => {
      expect(screen.getAllByText('Bạn không có quyền sửa danh mục.')).toHaveLength(1);
    });
    expect(screen.getByLabelText('Tên thể loại')).toHaveValue('Văn học');
  });

  // FR-11, SCR-08: xóa mục đang được sách sử dụng (409) phải hiển thị thông báo từ server và giữ nguyên dòng.
  it('hiển thị thông báo lỗi 409 khi xóa danh mục đang được sách sử dụng', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(createPageResponse(SINGLE_CATEGORY))
      .mockResolvedValueOnce(
        createJsonResponse(
          {
            status: 409,
            code: 'CONFLICT',
            message: 'Không xóa được: đang được sách sử dụng',
          },
          409,
        ),
      );

    renderCatalogPage();

    await waitFor(() => {
      expect(screen.getByText('Văn học')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Xóa thể loại Văn học' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Xóa' }));

    await waitFor(() => {
      expect(screen.getByText('Không xóa được: đang được sách sử dụng')).toBeInTheDocument();
    });
    expect(screen.getByText('Văn học')).toBeInTheDocument();
  });

  // FR-04, FR-11: khi xóa nhận 403 thì chỉ hiện một thông báo từ ApiFeedbackBridge, không báo lần hai.
  it('không báo thông báo trùng lần hai khi xóa danh mục nhận mã 403', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(createPageResponse(SINGLE_CATEGORY))
      .mockResolvedValueOnce(
        createJsonResponse(
          { status: 403, code: 'FORBIDDEN', message: 'Bạn không có quyền xóa thể loại này.' },
          403,
        ),
      );

    renderCatalogPage();

    await waitFor(() => {
      expect(screen.getByText('Văn học')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Xóa thể loại Văn học' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Xóa' }));

    await waitFor(() => {
      expect(screen.getAllByText('Bạn không có quyền xóa thể loại này.')).toHaveLength(1);
    });
  });

  // FR-11: xóa dòng cuối cùng của trang cuối phải tự động lùi về trang trước đó để không rơi vào trang rỗng.
  it('lùi một trang khi xóa dòng cuối cùng của trang cuối', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        createPageResponse(SINGLE_CATEGORY, { page: 0, size: 20, totalItems: 21, totalPages: 2 }),
      )
      .mockResolvedValueOnce(
        createPageResponse([{ id: 21, name: 'Triết học', description: null }], {
          page: 1,
          size: 20,
          totalItems: 21,
          totalPages: 2,
        }),
      )
      .mockResolvedValueOnce(createJsonResponse(undefined, 204))
      .mockResolvedValueOnce(
        createPageResponse(SINGLE_CATEGORY, { page: 0, size: 20, totalItems: 20, totalPages: 1 }),
      );
    globalThis.fetch = fetchMock;

    renderCatalogPage();

    await waitFor(() => {
      expect(screen.getByText('Văn học')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTitle('2'));
    await waitFor(() => {
      expect(screen.getByText('Triết học')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Xóa thể loại Triết học' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Xóa' }));

    await waitFor(() => {
      expect(screen.getByText('Văn học')).toBeInTheDocument();
    });
    expect(fetchMock.mock.calls[2][0]).toBe('/api/categories/21');
    expect(fetchMock.mock.calls[2][1].method).toBe('DELETE');
    expect(fetchMock.mock.calls[3][0]).toBe('/api/categories?page=0&size=20');
  });

  // FR-11: phản hồi cũ về muộn không được ghi đè phản hồi mới hơn khi chuyển trang liên tiếp.
  it('không ghi đè dữ liệu mới khi phản hồi cũ về muộn', async () => {
    let resolvePage2;
    let resolvePage3;
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        createPageResponse([{ id: 1, name: 'Trang 1', description: null }], {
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

    const { result } = renderHook(() => useCatalogList(CATALOG_KINDS.CATEGORIES));

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.items[0].name).toBe('Trang 1');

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
        createPageResponse([{ id: 41, name: 'Trang 3', description: null }], {
          page: 2,
          size: 20,
          totalItems: 45,
          totalPages: 3,
        }),
      );
    });

    await waitFor(() => {
      expect(result.current.items[0].name).toBe('Trang 3');
    });

    await act(async () => {
      resolvePage2(
        createPageResponse([{ id: 21, name: 'Trang 2 cũ', description: null }], {
          page: 1,
          size: 20,
          totalItems: 45,
          totalPages: 3,
        }),
      );
    });

    expect(result.current.items[0].name).toBe('Trang 3');
    expect(result.current.page).toBe(2);
  });
});
