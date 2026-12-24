import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { appTheme } from '../theme/themeConfig';
import { CatalogPage } from './CatalogPage';

function createJsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => JSON.stringify(data),
  };
}

function makeBook(id, overrides = {}) {
  return {
    id,
    isbn: `978-000${id}`,
    title: `Sách mẫu ${id}`,
    authors: [{ id: 1, name: 'Nguyễn Văn A' }],
    category: { id: 1, name: 'Văn học' },
    publisher: { id: 1, name: 'NXB Trẻ' },
    publishYear: 2022,
    coverUrl: null,
    totalCopies: 3,
    availableCopies: 2,
    ...overrides,
  };
}

const SAMPLE_CATEGORIES = {
  items: [
    { id: 1, name: 'Văn học' },
    { id: 2, name: 'Công nghệ thông tin' },
  ],
  page: 0,
  size: 100,
  totalItems: 2,
  totalPages: 1,
};

const SAMPLE_AUTHORS = {
  items: [{ id: 5, name: 'Nam Cao' }],
  page: 0,
  size: 100,
  totalItems: 1,
  totalPages: 1,
};

const SAMPLE_PUBLISHERS = {
  items: [{ id: 3, name: 'NXB Trẻ' }],
  page: 0,
  size: 100,
  totalItems: 1,
  totalPages: 1,
};

function RouterControls() {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <div>
      <div data-testid="catalog-url">{`${location.pathname}${location.search}`}</div>
      <button type="button" onClick={() => navigate(-1)}>
        Quay lại trình duyệt
      </button>
      <button type="button" onClick={() => navigate(1)}>
        Tiến tới trình duyệt
      </button>
    </div>
  );
}

function DetailProbe() {
  const location = useLocation();
  return (
    <div>
      <div data-testid="detail-path">{location.pathname}</div>
      <div data-testid="detail-from">{location.state?.from || ''}</div>
    </div>
  );
}

function renderCatalogPage(initialPath = '/tra-cuu') {
  return render(
    <ConfigProvider
      locale={viVN}
      theme={{ ...appTheme, token: { ...appTheme.token, motion: false } }}
    >
      <AntdApp>
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route
              path="/tra-cuu"
              element={
                <>
                  <RouterControls />
                  <CatalogPage />
                </>
              }
            />
            <Route path="/sach/:id" element={<DetailProbe />} />
          </Routes>
        </MemoryRouter>
      </AntdApp>
    </ConfigProvider>,
  );
}

function createCatalogFetchMock(booksHandler) {
  return vi.fn((url, options) => {
    if (url.startsWith('/api/categories')) {
      return Promise.resolve(createJsonResponse(SAMPLE_CATEGORIES));
    }
    if (url.startsWith('/api/authors')) {
      return Promise.resolve(createJsonResponse(SAMPLE_AUTHORS));
    }
    if (url.startsWith('/api/publishers')) {
      return Promise.resolve(createJsonResponse(SAMPLE_PUBLISHERS));
    }
    if (url.startsWith('/api/books')) {
      return booksHandler(url, options);
    }
    return Promise.reject(new Error(`Unexpected URL: ${url}`));
  });
}

describe('CatalogPage (FR-15, SCR-03)', () => {
  const originalFetch = globalThis.fetch;
  const originalMatchMedia = window.matchMedia;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    window.matchMedia = originalMatchMedia;
    vi.restoreAllMocks();
  });

  // FR-15, SCR-03: mở thẳng URL có bộ lọc và trang từ 1 phải gọi API đúng trang từ 0, cỡ 12, hiển thị "Tổng n đầu sách" và truyền URL về trang chi tiết.
  it('đọc bộ lọc, sắp xếp, trang từ URL khi mở link trực tiếp và bỏ qua tham số sai', async () => {
    const user = userEvent.setup();
    const bookCalls = [];
    globalThis.fetch = createCatalogFetchMock((url) => {
      bookCalls.push(url);
      return Promise.resolve(
        createJsonResponse({
          items: [makeBook(15, { title: 'Java nâng cao', availableCopies: 1 })],
          page: 1,
          size: 12,
          totalItems: 15,
          totalPages: 2,
        }),
      );
    });

    const { unmount } = renderCatalogPage(
      '/tra-cuu?q=java&categoryId=2&available=true&sort=title,asc&page=2',
    );

    await waitFor(() => {
      expect(screen.getByText('Java nâng cao')).toBeInTheDocument();
    });

    expect(screen.getByText('Tổng 15 đầu sách')).toBeInTheDocument();
    expect(screen.getByLabelText('Từ khóa tìm kiếm')).toHaveValue('java');
    expect(screen.getByLabelText('Chỉ còn sách')).toBeChecked();

    expect(bookCalls).toHaveLength(1);
    const parsedUrl = new URL(bookCalls[0], 'http://localhost');
    expect(parsedUrl.searchParams.get('q')).toBe('java');
    expect(parsedUrl.searchParams.get('categoryId')).toBe('2');
    expect(parsedUrl.searchParams.get('available')).toBe('true');
    expect(parsedUrl.searchParams.get('sort')).toBe('title,asc');
    expect(parsedUrl.searchParams.get('page')).toBe('1');
    expect(parsedUrl.searchParams.get('size')).toBe('12');

    await user.click(screen.getByRole('link', { name: /Java nâng cao/i }));
    expect(screen.getByTestId('detail-path')).toHaveTextContent('/sach/15');
    expect(screen.getByTestId('detail-from')).toHaveTextContent(
      '/tra-cuu?q=java&categoryId=2&available=true&sort=title,asc&page=2',
    );
    unmount();

    bookCalls.length = 0;
    renderCatalogPage('/tra-cuu?categoryId=abc&page=-3&sort=invalid&yearFrom=xyz');

    await waitFor(() => {
      expect(screen.getByText('Java nâng cao')).toBeInTheDocument();
    });
    expect(bookCalls).toHaveLength(1);
    const fallbackUrl = new URL(bookCalls[0], 'http://localhost');
    expect(fallbackUrl.searchParams.get('categoryId')).toBeNull();
    expect(fallbackUrl.searchParams.get('yearFrom')).toBeNull();
    expect(fallbackUrl.searchParams.get('page')).toBe('0');
    expect(fallbackUrl.searchParams.get('size')).toBe('12');
    expect(fallbackUrl.searchParams.get('sort')).toBe('createdAt,desc');
  });

  // FR-15, SCR-03: ô từ khóa không gọi API theo từng phím; đổi bộ lọc hoặc sắp xếp từ trang 2 phải về trang 1; bấm Back ra đúng kết quả trước đó.
  it('không gọi API theo từng phím, về trang 1 khi đổi bộ lọc và khôi phục kết quả khi bấm Back', async () => {
    const user = userEvent.setup();
    const bookCalls = [];
    globalThis.fetch = createCatalogFetchMock((url) => {
      bookCalls.push(url);
      const parsed = new URL(url, 'http://localhost');
      const q = parsed.searchParams.get('q');
      const available = parsed.searchParams.get('available');
      const page = Number(parsed.searchParams.get('page') || 0);

      if (available === 'true') {
        return Promise.resolve(
          createJsonResponse({
            items: [makeBook(30, { title: 'Sách còn sẵn' })],
            page,
            size: 12,
            totalItems: 1,
            totalPages: 1,
          }),
        );
      }

      if (q === 'Spring') {
        return Promise.resolve(
          createJsonResponse({
            items: [makeBook(20, { title: 'Spring Boot Thực Chiến' })],
            page,
            size: 12,
            totalItems: 25,
            totalPages: 3,
          }),
        );
      }

      return Promise.resolve(
        createJsonResponse({
          items: [makeBook(page === 1 ? 13 : 1, { title: `Trang ${page + 1}` })],
          page,
          size: 12,
          totalItems: 25,
          totalPages: 3,
        }),
      );
    });

    renderCatalogPage('/tra-cuu?page=2');

    await waitFor(() => {
      expect(screen.getByText('Trang 2')).toBeInTheDocument();
    });
    expect(bookCalls).toHaveLength(1);

    const keywordInput = screen.getByLabelText('Từ khóa tìm kiếm');
    await user.type(keywordInput, 'Spring');
    expect(bookCalls).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: /Tìm kiếm/i }));

    await waitFor(() => {
      expect(screen.getByText('Spring Boot Thực Chiến')).toBeInTheDocument();
    });
    expect(screen.getByTestId('catalog-url')).toHaveTextContent('/tra-cuu?q=Spring');
    expect(new URL(bookCalls[1], 'http://localhost').searchParams.get('page')).toBe('0');

    await user.click(screen.getByRole('checkbox', { name: 'Chỉ còn sách' }));
    await waitFor(() => {
      expect(screen.getByText('Sách còn sẵn')).toBeInTheDocument();
    });
    expect(screen.getByTestId('catalog-url')).toHaveTextContent('/tra-cuu?q=Spring&available=true');

    await user.click(screen.getByRole('button', { name: 'Quay lại trình duyệt' }));
    await waitFor(() => {
      expect(screen.getByText('Spring Boot Thực Chiến')).toBeInTheDocument();
    });
    expect(screen.getByTestId('catalog-url')).toHaveTextContent('/tra-cuu?q=Spring');
    expect(screen.getByRole('checkbox', { name: 'Chỉ còn sách' })).not.toBeChecked();

    await user.click(screen.getByTitle('2'));
    await waitFor(() => {
      expect(screen.getByTestId('catalog-url')).toHaveTextContent('/tra-cuu?q=Spring&page=2');
      const lastBookUrl = new URL(bookCalls[bookCalls.length - 1], 'http://localhost');
      expect(lastBookUrl.searchParams.get('page')).toBe('1');
      expect(lastBookUrl.searchParams.get('size')).toBe('12');
    });

    await user.click(screen.getByRole('combobox', { name: 'Sắp xếp' }));
    await user.click(await screen.findByTitle('Tên sách (A–Z)'));
    await waitFor(() => {
      expect(screen.getByTestId('catalog-url')).toHaveTextContent(
        '/tra-cuu?q=Spring&sort=title%2Casc',
      );
      const sortedUrl = new URL(bookCalls[bookCalls.length - 1], 'http://localhost');
      expect(sortedUrl.searchParams.get('sort')).toBe('title,asc');
      expect(sortedUrl.searchParams.get('page')).toBe('0');
    });
  });

  // FR-15, SCR-03: khi bấm Back/Forward trên trình duyệt, ô từ khóa, từ năm và đến năm phải khớp đúng URL hiện tại (không giữ bản nháp cũ).
  it('đồng bộ lại ô từ khóa, từ năm, đến năm khớp URL khi bấm Back và Forward', async () => {
    const user = userEvent.setup();
    globalThis.fetch = createCatalogFetchMock((url) => {
      const parsed = new URL(url, 'http://localhost');
      const q = parsed.searchParams.get('q');
      return Promise.resolve(
        createJsonResponse({
          items: [makeBook(q ? 2 : 1, { title: q ? `Kết quả ${q}` : 'Danh sách mặc định' })],
          page: 0,
          size: 12,
          totalItems: 1,
          totalPages: 1,
        }),
      );
    });

    renderCatalogPage('/tra-cuu');

    await waitFor(() => {
      expect(screen.getByText('Danh sách mặc định')).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText('Từ khóa tìm kiếm'), 'abc');
    await user.type(screen.getByLabelText('Từ năm'), '2020');
    await user.type(screen.getByLabelText('Đến năm'), '2024');
    await user.click(screen.getByRole('button', { name: /Tìm kiếm/i }));

    await waitFor(() => {
      expect(screen.getByText('Kết quả abc')).toBeInTheDocument();
    });
    expect(screen.getByTestId('catalog-url')).toHaveTextContent(
      '/tra-cuu?q=abc&yearFrom=2020&yearTo=2024',
    );

    await user.click(screen.getByRole('button', { name: 'Quay lại trình duyệt' }));

    await waitFor(() => {
      expect(screen.getByText('Danh sách mặc định')).toBeInTheDocument();
    });
    expect(screen.getByTestId('catalog-url')).toHaveTextContent('/tra-cuu');
    expect(screen.getByLabelText('Từ khóa tìm kiếm')).toHaveValue('');
    expect(screen.getByLabelText('Từ năm')).toHaveValue('');
    expect(screen.getByLabelText('Đến năm')).toHaveValue('');

    await user.click(screen.getByRole('button', { name: 'Tiến tới trình duyệt' }));

    await waitFor(() => {
      expect(screen.getByText('Kết quả abc')).toBeInTheDocument();
    });
    expect(screen.getByTestId('catalog-url')).toHaveTextContent(
      '/tra-cuu?q=abc&yearFrom=2020&yearTo=2024',
    );
    expect(screen.getByLabelText('Từ khóa tìm kiếm')).toHaveValue('abc');
    expect(screen.getByLabelText('Từ năm')).toHaveValue('2020');
    expect(screen.getByLabelText('Đến năm')).toHaveValue('2024');
  });

  // FR-15, SCR-03: từ năm lớn hơn đến năm phải báo lỗi ngay và tuyệt đối không gọi API (cả khi gõ lẫn khi mở link).
  it('báo lỗi ngay và không gọi API khi từ năm lớn hơn đến năm', async () => {
    const user = userEvent.setup();
    const bookCalls = [];
    globalThis.fetch = createCatalogFetchMock((url) => {
      bookCalls.push(url);
      return Promise.resolve(
        createJsonResponse({
          items: [makeBook(1)],
          page: 0,
          size: 12,
          totalItems: 1,
          totalPages: 1,
        }),
      );
    });

    const { unmount } = renderCatalogPage('/tra-cuu?yearFrom=2025&yearTo=2020');

    await waitFor(() => {
      expect(screen.getByText('Từ năm không được lớn hơn đến năm')).toBeInTheDocument();
    });
    expect(bookCalls).toHaveLength(0);
    unmount();

    renderCatalogPage('/tra-cuu');
    await waitFor(() => {
      expect(screen.getByText('Sách mẫu 1')).toBeInTheDocument();
    });
    expect(bookCalls).toHaveLength(1);

    await user.type(screen.getByLabelText('Từ năm'), '2025');
    await user.type(screen.getByLabelText('Đến năm'), '2020');

    expect(screen.getByText('Từ năm không được lớn hơn đến năm')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Tìm kiếm/i }));
    expect(bookCalls).toHaveLength(1);
  });

  // FR-15, SPRINT-2-FE-chung: phản hồi cũ về muộn không được ghi đè kết quả của yêu cầu mới hơn.
  it('không để phản hồi cũ về muộn ghi đè kết quả của bộ lọc mới hơn', async () => {
    const user = userEvent.setup();
    let resolveSlowRequest;
    let resolveFastRequest;

    globalThis.fetch = createCatalogFetchMock((url) => {
      const parsed = new URL(url, 'http://localhost');
      if (parsed.searchParams.get('available') === 'true') {
        return new Promise((resolve) => {
          resolveFastRequest = resolve;
        });
      }
      return new Promise((resolve) => {
        resolveSlowRequest = resolve;
      });
    });

    renderCatalogPage('/tra-cuu');

    await waitFor(() => {
      expect(resolveSlowRequest).toBeTypeOf('function');
    });

    await user.click(screen.getByRole('checkbox', { name: 'Chỉ còn sách' }));

    await waitFor(() => {
      expect(resolveFastRequest).toBeTypeOf('function');
    });

    resolveFastRequest(
      createJsonResponse({
        items: [makeBook(2, { title: 'Kết quả mới' })],
        page: 0,
        size: 12,
        totalItems: 1,
        totalPages: 1,
      }),
    );

    await waitFor(() => {
      expect(screen.getByText('Kết quả mới')).toBeInTheDocument();
    });

    resolveSlowRequest(
      createJsonResponse({
        items: [makeBook(1, { title: 'Kết quả cũ về muộn' })],
        page: 0,
        size: 12,
        totalItems: 1,
        totalPages: 1,
      }),
    );

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.getByText('Kết quả mới')).toBeInTheDocument();
    expect(screen.queryByText('Kết quả cũ về muộn')).not.toBeInTheDocument();
  });

  // FR-15, NFR-09, SCR-03: đủ ba trạng thái tải, lỗi kèm Thử lại, rỗng đúng câu đặc tả và trang 403 khi API trả 403.
  it('hiển thị đúng trạng thái lỗi kèm Thử lại, trạng thái rỗng và trang 403', async () => {
    const user = userEvent.setup();
    let callCount = 0;
    globalThis.fetch = createCatalogFetchMock(() => {
      callCount += 1;
      if (callCount === 1) {
        return Promise.resolve(
          createJsonResponse({ status: 500, code: 'INTERNAL_ERROR', message: 'Lỗi tải' }, 500),
        );
      }
      if (callCount === 2) {
        return Promise.resolve(
          createJsonResponse({ items: [], page: 0, size: 12, totalItems: 0, totalPages: 0 }),
        );
      }
      return Promise.resolve(
        createJsonResponse({ status: 403, code: 'FORBIDDEN', message: 'Thiếu quyền' }, 403),
      );
    });

    const { unmount } = renderCatalogPage('/tra-cuu');

    await waitFor(() => {
      expect(screen.getByText('Không tải được danh sách sách')).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: 'Thử lại' }));

    await waitFor(() => {
      expect(screen.getByText('Không tìm thấy sách phù hợp')).toBeInTheDocument();
    });
    expect(screen.getByText('Tổng 0 đầu sách')).toBeInTheDocument();
    unmount();

    renderCatalogPage('/tra-cuu');
    await waitFor(() => {
      expect(screen.getByText('403')).toBeInTheDocument();
    });
  });

  // FR-15, NFR-08, SCR-03: trên màn hình mobile 375 px, bộ lọc thu gọn được phía sau nút Bộ lọc.
  it('thu gọn và mở rộng khối bộ lọc trên màn hình hẹp', async () => {
    const user = userEvent.setup();
    window.matchMedia = (query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    });

    globalThis.fetch = createCatalogFetchMock(() =>
      Promise.resolve(
        createJsonResponse({
          items: [makeBook(1)],
          page: 0,
          size: 12,
          totalItems: 1,
          totalPages: 1,
        }),
      ),
    );

    renderCatalogPage('/tra-cuu');

    await waitFor(() => {
      expect(screen.getByText('Sách mẫu 1')).toBeInTheDocument();
    });

    const toggleButton = screen.getByRole('button', { name: /Bộ lọc/ });
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByLabelText('Từ năm')).not.toBeInTheDocument();

    await user.click(toggleButton);
    expect(toggleButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText('Từ năm')).toBeInTheDocument();
  });
});
