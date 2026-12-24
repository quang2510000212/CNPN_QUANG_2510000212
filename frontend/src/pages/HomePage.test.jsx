import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { GUEST_AUTH_STATE } from '../auth/authContext';
import { AuthProvider } from '../auth/AuthProvider';
import { appTheme } from '../theme/themeConfig';
import { HomePage } from './HomePage';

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

function renderHomePage(authValue = GUEST_AUTH_STATE) {
  return render(
    <ConfigProvider
      locale={viVN}
      theme={{ ...appTheme, token: { ...appTheme.token, motion: false } }}
    >
      <AntdApp>
        <AuthProvider value={authValue}>
          <MemoryRouter initialEntries={['/']}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/tra-cuu" element={<LocationProbe />} />
              <Route path="/sach/:id" element={<LocationProbe />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </AntdApp>
    </ConfigProvider>,
  );
}

const SAMPLE_NEW_BOOKS = {
  items: [
    {
      id: 1,
      isbn: '978-1',
      title: 'Dế Mèn Phiêu Lưu Ký',
      authors: [{ id: 1, name: 'Tô Hoài' }],
      category: { id: 1, name: 'Văn học' },
      publisher: { id: 1, name: 'Kim Đồng' },
      publishYear: 2024,
      coverUrl: null,
      totalCopies: 4,
      availableCopies: 2,
    },
    {
      id: 2,
      isbn: '978-2',
      title: 'Lão Hạc',
      authors: [{ id: 2, name: 'Nam Cao' }],
      category: { id: 1, name: 'Văn học' },
      publisher: { id: 2, name: 'NXB Văn học' },
      publishYear: 2023,
      coverUrl: null,
      totalCopies: 3,
      availableCopies: 0,
    },
  ],
  page: 0,
  size: 8,
  totalItems: 2,
  totalPages: 1,
};

describe('HomePage (FR-15, SCR-02)', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  // FR-15, SCR-02: trang chủ tải đúng 8 sách mới (createdAt,desc), không hiển thị khối gợi ý FR-17 ở Sprint 2.
  it('tải khối Sách mới với size=8, sort=createdAt,desc và không có khối Gợi ý cho bạn', async () => {
    let resolveBooks;
    const fetchMock = vi.fn().mockReturnValue(
      new Promise((resolve) => {
        resolveBooks = resolve;
      }),
    );
    globalThis.fetch = fetchMock;

    renderHomePage({
      ...GUEST_AUTH_STATE,
      isAuthenticated: true,
      user: { id: 'u-1', username: 'docgia01', fullName: 'Nguyễn An', roles: ['READER'] },
    });

    const loadingStatus = screen.getByRole('status', { name: 'Đang tải danh sách sách mới' });
    expect(loadingStatus).toBeInTheDocument();
    expect(screen.queryByText('Gợi ý cho bạn')).not.toBeInTheDocument();

    resolveBooks(createJsonResponse(SAMPLE_NEW_BOOKS));

    await waitFor(() => {
      expect(screen.getByText('Dế Mèn Phiêu Lưu Ký')).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const requestedUrl = new URL(fetchMock.mock.calls[0][0], 'http://localhost');
    expect(requestedUrl.pathname).toBe('/api/books');
    expect(requestedUrl.searchParams.get('page')).toBe('0');
    expect(requestedUrl.searchParams.get('size')).toBe('8');
    expect(requestedUrl.searchParams.get('sort')).toBe('createdAt,desc');

    expect(screen.getByText('Sách mới')).toBeInTheDocument();
    expect(screen.getByText('Còn 2 bản')).toBeInTheDocument();
    expect(screen.getByText('Hết sách')).toBeInTheDocument();
    expect(screen.queryByText('Gợi ý cho bạn')).not.toBeInTheDocument();
  });

  // FR-15, SCR-02: ô tìm lớn chuyển sang /tra-cuu?q=... khi bấm Tìm sách, không gọi API khi đang gõ; bấm thẻ sang /sach/:id.
  it('chuyển sang /tra-cuu kèm từ khóa khi tìm sách và sang /sach/:id khi bấm thẻ sách', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(createJsonResponse(SAMPLE_NEW_BOOKS));
    globalThis.fetch = fetchMock;

    const { unmount } = renderHomePage();

    await waitFor(() => {
      expect(screen.getByText('Dế Mèn Phiêu Lưu Ký')).toBeInTheDocument();
    });

    const searchInput = screen.getByLabelText('Tìm sách theo tên sách, tác giả hoặc ISBN');
    await user.type(searchInput, '  Clean Code  ');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Tìm sách/i }));
    expect(screen.getByTestId('current-location')).toHaveTextContent('/tra-cuu?q=Clean+Code');
    unmount();

    renderHomePage();
    await waitFor(() => {
      expect(screen.getByText('Lão Hạc')).toBeInTheDocument();
    });
    await user.click(screen.getByRole('link', { name: /Lão Hạc/i }));
    expect(screen.getByTestId('current-location')).toHaveTextContent('/sach/2');
  });

  // FR-15, NFR-09, SCR-02: hiển thị đúng câu lỗi kèm Thử lại và câu rỗng khi thư viện chưa có sách.
  it('hiển thị lỗi kèm Thử lại rồi hiển thị trạng thái rỗng khi chưa có sách nào', async () => {
    const user = userEvent.setup();
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(
        createJsonResponse({ status: 500, code: 'INTERNAL_ERROR', message: 'Lỗi hệ thống' }, 500),
      )
      .mockResolvedValueOnce(
        createJsonResponse({ items: [], page: 0, size: 8, totalItems: 0, totalPages: 0 }),
      );

    renderHomePage();

    await waitFor(() => {
      expect(screen.getByText('Không tải được danh sách sách mới')).toBeInTheDocument();
    });
    expect(screen.getByText('Lỗi hệ thống')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Thử lại' }));

    await waitFor(() => {
      expect(screen.getByText('Chưa có sách nào trong thư viện')).toBeInTheDocument();
    });
  });

  // FR-04, NFR-09: nếu API sách mới trả 403 thì hiển thị trang 403 dùng chung.
  it('hiển thị trang 403 khi API trả mã 403', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(
        createJsonResponse({ status: 403, code: 'FORBIDDEN', message: 'Thiếu quyền' }, 403),
      );

    renderHomePage();

    await waitFor(() => {
      expect(screen.getByText('403')).toBeInTheDocument();
    });
  });
});
