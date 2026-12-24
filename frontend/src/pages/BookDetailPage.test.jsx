import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { appTheme } from '../theme/themeConfig';
import { BookDetailPage } from './BookDetailPage';

function createJsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => JSON.stringify(data),
  };
}

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="current-location">{`${location.pathname}${location.search}`}</div>;
}

function renderBookDetail(initialEntry) {
  return render(
    <ConfigProvider
      locale={viVN}
      theme={{ ...appTheme, token: { ...appTheme.token, motion: false } }}
    >
      <AntdApp>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/sach/:id" element={<BookDetailPage />} />
            <Route path="/tra-cuu" element={<LocationProbe />} />
            <Route path="/" element={<LocationProbe />} />
          </Routes>
        </MemoryRouter>
      </AntdApp>
    </ConfigProvider>,
  );
}

const BOOK_TEN = {
  id: 10,
  isbn: '978-604-1-00010-1',
  title: 'Thiết Kế Phần Mềm Sạch',
  authors: [
    { id: 1, name: 'Robert C. Martin' },
    { id: 2, name: 'Nguyễn Minh' },
  ],
  category: { id: 2, name: 'Công nghệ thông tin' },
  publisher: { id: 3, name: 'NXB Khoa học' },
  publishYear: 2024,
  coverUrl: null,
  totalCopies: 5,
  availableCopies: 2,
  description: 'Hướng dẫn kiến trúc và nguyên lý thiết kế phần mềm.',
  price: 185000,
};

const BOOK_TWENTY = {
  id: 20,
  isbn: '978-604-1-00020-2',
  title: 'Kiến Trúc Vi Dịch Vụ',
  authors: [{ id: 3, name: 'Sam Newman' }],
  category: { id: 2, name: 'Công nghệ thông tin' },
  publisher: { id: 3, name: 'NXB Khoa học' },
  publishYear: 2025,
  coverUrl: null,
  totalCopies: 3,
  availableCopies: 0,
  description: 'Tài liệu chuyên sâu về hệ thống phân tán.',
  price: 240000,
};

const SIMILAR_FOR_TEN = [
  {
    id: 20,
    isbn: '978-604-1-00020-2',
    title: 'Kiến Trúc Vi Dịch Vụ',
    authors: [{ id: 3, name: 'Sam Newman' }],
    category: { id: 2, name: 'Công nghệ thông tin' },
    publisher: { id: 3, name: 'NXB Khoa học' },
    publishYear: 2025,
    coverUrl: null,
    totalCopies: 3,
    availableCopies: 0,
  },
];

describe('BookDetailPage (FR-16, SCR-04)', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  // FR-16, SCR-04: hiển thị đủ thông tin sách, định dạng giá, "n/m bản sẵn sàng", khối sách tương tự và chưa có nút Đặt trước ở Sprint 2.
  it('hiển thị đầy đủ chi tiết sách, n/m bản sẵn sàng, sách tương tự và chưa có nút Đặt trước', async () => {
    const fetchMock = vi.fn((url) => {
      if (url === '/api/books/10') {
        return Promise.resolve(createJsonResponse(BOOK_TEN));
      }
      if (url === '/api/books/10/similar?limit=8') {
        return Promise.resolve(createJsonResponse(SIMILAR_FOR_TEN));
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });
    globalThis.fetch = fetchMock;

    renderBookDetail('/sach/10');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Thiết Kế Phần Mềm Sạch' })).toBeInTheDocument();
    });

    expect(screen.getByText('Robert C. Martin, Nguyễn Minh')).toBeInTheDocument();
    expect(screen.getByText('Công nghệ thông tin')).toBeInTheDocument();
    expect(screen.getByText('NXB Khoa học')).toBeInTheDocument();
    expect(screen.getByText('2024')).toBeInTheDocument();
    expect(screen.getByText('978-604-1-00010-1')).toBeInTheDocument();
    expect(screen.getByText('185.000 đ')).toBeInTheDocument();
    expect(screen.getByText('Còn sách')).toBeInTheDocument();
    expect(screen.getByText('2/5 bản sẵn sàng')).toBeInTheDocument();
    expect(
      screen.getByText('Hướng dẫn kiến trúc và nguyên lý thiết kế phần mềm.'),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Sách tương tự' })).toBeInTheDocument();
    });
    expect(screen.getByRole('link', { name: /Kiến Trúc Vi Dịch Vụ/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Đặt trước/i })).not.toBeInTheDocument();
  });

  // FR-16, SCR-04: nút "Quay lại" trả về đúng bộ lọc tra cứu trước đó; nếu vào thẳng bằng link thì về /tra-cuu.
  it('nút Quay lại về đúng URL bộ lọc tra cứu hoặc mặc định /tra-cuu khi mở thẳng link', async () => {
    const user = userEvent.setup();
    globalThis.fetch = vi.fn((url) => {
      if (url === '/api/books/10') {
        return Promise.resolve(createJsonResponse(BOOK_TEN));
      }
      return Promise.resolve(createJsonResponse([]));
    });

    const { unmount } = renderBookDetail({
      pathname: '/sach/10',
      state: { from: '/tra-cuu?q=clean&categoryId=2&page=2' },
    });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Thiết Kế Phần Mềm Sạch' })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Quay lại/i }));
    expect(screen.getByTestId('current-location')).toHaveTextContent(
      '/tra-cuu?q=clean&categoryId=2&page=2',
    );
    unmount();

    renderBookDetail('/sach/10');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Thiết Kế Phần Mềm Sạch' })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Quay lại/i }));
    expect(screen.getByTestId('current-location')).toHaveTextContent('/tra-cuu');
  });

  // FR-16, 04-thiet-ke-ui mục 1 & 5: mã sách không hợp lệ (không gọi API) hoặc API trả 404 phải hiện trang 404.
  it('hiển thị trang 404 khi mã sách sai định dạng mà không gọi API, hoặc khi API trả 404', async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(
        createJsonResponse({ status: 404, code: 'NOT_FOUND', message: 'Không tìm thấy sách' }, 404),
      ),
    );
    globalThis.fetch = fetchMock;

    const { unmount } = renderBookDetail('/sach/khong-hop-le');
    expect(screen.getByText('404')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    unmount();

    renderBookDetail('/sach/9999');
    await waitFor(() => {
      expect(screen.getByText('404')).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalled();
  });

  // FR-16, SCR-04: sách tương tự rỗng hoặc lỗi thì phải ẩn hoàn toàn khối "Sách tương tự" nhưng vẫn hiện chi tiết sách.
  it('ẩn khối Sách tương tự khi API sách tương tự lỗi hoặc trả rỗng', async () => {
    globalThis.fetch = vi.fn((url) => {
      if (url === '/api/books/10') {
        return Promise.resolve(createJsonResponse(BOOK_TEN));
      }
      return Promise.resolve(
        createJsonResponse({ status: 500, code: 'INTERNAL_ERROR', message: 'Lỗi' }, 500),
      );
    });

    const { unmount } = renderBookDetail('/sach/10');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Thiết Kế Phần Mềm Sạch' })).toBeInTheDocument();
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByRole('heading', { name: 'Sách tương tự' })).not.toBeInTheDocument();
    unmount();

    globalThis.fetch = vi.fn((url) => {
      if (url === '/api/books/10') {
        return Promise.resolve(createJsonResponse(BOOK_TEN));
      }
      return Promise.resolve(createJsonResponse([]));
    });

    renderBookDetail('/sach/10');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Thiết Kế Phần Mềm Sạch' })).toBeInTheDocument();
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByRole('heading', { name: 'Sách tương tự' })).not.toBeInTheDocument();
  });

  // FR-16, SCR-04: khi chuyển từ sách này sang sách khác (bấm thẻ sách tương tự), dữ liệu sách cũ phải biến mất ngay khi đang tải sách mới.
  it('không hiển thị dữ liệu sách cũ khi chuyển sang sách khác', async () => {
    const user = userEvent.setup();
    let resolveBookTwenty;

    globalThis.fetch = vi.fn((url) => {
      if (url === '/api/books/10') {
        return Promise.resolve(createJsonResponse(BOOK_TEN));
      }
      if (url === '/api/books/10/similar?limit=8') {
        return Promise.resolve(createJsonResponse(SIMILAR_FOR_TEN));
      }
      if (url === '/api/books/20') {
        return new Promise((resolve) => {
          resolveBookTwenty = resolve;
        });
      }
      if (url === '/api/books/20/similar?limit=8') {
        return Promise.resolve(createJsonResponse([]));
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    renderBookDetail({
      pathname: '/sach/10',
      state: { from: '/tra-cuu?q=clean' },
    });

    await waitFor(() => {
      expect(screen.getByRole('link', { name: /Kiến Trúc Vi Dịch Vụ/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('link', { name: /Kiến Trúc Vi Dịch Vụ/i }));

    await waitFor(() => {
      expect(screen.getByRole('status', { name: 'Đang tải thông tin sách' })).toBeInTheDocument();
    });
    expect(screen.queryByText('Thiết Kế Phần Mềm Sạch')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Hướng dẫn kiến trúc và nguyên lý thiết kế phần mềm.'),
    ).not.toBeInTheDocument();

    resolveBookTwenty(createJsonResponse(BOOK_TWENTY));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Kiến Trúc Vi Dịch Vụ' })).toBeInTheDocument();
    });
    expect(screen.getByText('Hết sách')).toBeInTheDocument();
    expect(screen.getByText('0/3 bản sẵn sàng')).toBeInTheDocument();
    expect(screen.getByText('240.000 đ')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Quay lại/i }));
    expect(screen.getByTestId('current-location')).toHaveTextContent('/tra-cuu?q=clean');
  });

  // FR-16, NFR-09: hiển thị lỗi kèm nút Thử lại khi tải thất bại và hiện trang 403 khi API trả 403.
  it('hiển thị lỗi kèm Thử lại khi tải chi tiết thất bại và hiển thị trang 403 khi API trả 403', async () => {
    const user = userEvent.setup();
    const serverError = { status: 500, code: 'INTERNAL_ERROR', message: 'Lỗi máy chủ' };
    let bookAttempt = 0;
    globalThis.fetch = vi.fn((url) => {
      if (url === '/api/books/10') {
        bookAttempt += 1;
        if (bookAttempt === 1) {
          return Promise.resolve(createJsonResponse(serverError, 500));
        }
        return Promise.resolve(createJsonResponse(BOOK_TEN));
      }
      return Promise.resolve(createJsonResponse([]));
    });

    const { unmount } = renderBookDetail('/sach/10');

    await waitFor(() => {
      expect(screen.getByText('Không tải được thông tin sách')).toBeInTheDocument();
    });
    expect(screen.getByText('Lỗi máy chủ')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Thử lại' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Thiết Kế Phần Mềm Sạch' })).toBeInTheDocument();
    });
    unmount();

    globalThis.fetch = vi.fn(() =>
      Promise.resolve(
        createJsonResponse({ status: 403, code: 'FORBIDDEN', message: 'Thiếu quyền' }, 403),
      ),
    );

    renderBookDetail('/sach/10');
    await waitFor(() => {
      expect(screen.getByText('403')).toBeInTheDocument();
    });
  });
});
