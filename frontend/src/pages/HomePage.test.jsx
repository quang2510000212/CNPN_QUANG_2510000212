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

const TEST_THEME = { ...appTheme, token: { ...appTheme.token, motion: false } };
const INITIAL_ENTRIES = ['/'];

function LocationProbe() {
  const location = useLocation();
  return (
    <div>
      <div data-testid="current-location">{`${location.pathname}${location.search}`}</div>
      <div data-testid="location-from">{location.state?.from ?? ''}</div>
    </div>
  );
}

function HomePageTestTree({ authValue = GUEST_AUTH_STATE }) {
  return (
    <ConfigProvider locale={viVN} theme={TEST_THEME}>
      <AntdApp>
        <AuthProvider value={authValue}>
          <MemoryRouter initialEntries={INITIAL_ENTRIES}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/tra-cuu" element={<LocationProbe />} />
              <Route path="/sach/:id" element={<LocationProbe />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </AntdApp>
    </ConfigProvider>
  );
}

function renderHomePage(authValue = GUEST_AUTH_STATE) {
  return render(<HomePageTestTree authValue={authValue} />);
}

function createSampleBook(id, title) {
  return {
    id,
    isbn: `978-${id}`,
    title,
    authors: [{ id, name: `Tác giả ${id}` }],
    category: { id: 1, name: 'Văn học' },
    publisher: { id: 1, name: 'Kim Đồng' },
    publishYear: 2024,
    coverUrl: null,
    totalCopies: 3,
    availableCopies: 1,
  };
}

function createRecommendationList(count, prefix = 'Sách gợi ý', startId = 101) {
  const list = [];
  for (let index = 0; index < count; index += 1) {
    list.push(createSampleBook(startId + index, `${prefix} ${index + 1}`));
  }
  return list;
}

const READER_ONE_AUTH = {
  ...GUEST_AUTH_STATE,
  isAuthenticated: true,
  user: { id: 'u-1', username: 'docgia01', fullName: 'Nguyễn An', roles: ['READER'] },
};

const READER_TWO_AUTH = {
  ...GUEST_AUTH_STATE,
  isAuthenticated: true,
  user: { id: 'u-2', username: 'docgia02', fullName: 'Trần Bình', roles: ['READER'] },
};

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

  // FR-15, FR-17, SCR-02: khách vào trang chủ chỉ tải 8 sách mới (createdAt,desc), không gọi API gợi ý.
  it('khách chỉ tải Sách mới (size=8, createdAt,desc) và không gọi API gợi ý', async () => {
    let resolveBooks;
    const fetchMock = vi.fn().mockReturnValue(
      new Promise((resolve) => {
        resolveBooks = resolve;
      }),
    );
    globalThis.fetch = fetchMock;

    renderHomePage();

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

  // FR-17, SCR-02: người đã đăng nhập thấy khối "Gợi ý cho bạn" (tối đa 8 thẻ, limit=8) đặt trên "Sách mới"; ẩn khi đang tải.
  it('hiển thị khối Gợi ý cho bạn trên Sách mới với limit=8 khi đã đăng nhập', async () => {
    const user = userEvent.setup();
    let resolveRecommendations;
    const nineRecommendations = createRecommendationList(9);

    const fetchMock = vi.fn((url) => {
      if (url.startsWith('/api/books')) {
        return Promise.resolve(createJsonResponse(SAMPLE_NEW_BOOKS));
      }
      if (url.startsWith('/api/me/recommendations')) {
        return new Promise((resolve) => {
          resolveRecommendations = resolve;
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });
    globalThis.fetch = fetchMock;

    renderHomePage(READER_ONE_AUTH);

    await waitFor(() => {
      expect(screen.getByText('Dế Mèn Phiêu Lưu Ký')).toBeInTheDocument();
      expect(resolveRecommendations).toBeTypeOf('function');
    });

    expect(screen.queryByRole('heading', { name: 'Gợi ý cho bạn' })).not.toBeInTheDocument();

    const recCall = fetchMock.mock.calls.find(([url]) => url.includes('/me/recommendations'));
    expect(recCall).toBeDefined();
    const recUrl = new URL(recCall[0], 'http://localhost');
    expect(recUrl.pathname).toBe('/api/me/recommendations');
    expect(recUrl.searchParams.get('limit')).toBe('8');

    resolveRecommendations(createJsonResponse(nineRecommendations));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Gợi ý cho bạn' })).toBeInTheDocument();
    });

    const recommendationsHeading = screen.getByRole('heading', { name: 'Gợi ý cho bạn' });
    const newBooksHeading = screen.getByRole('heading', { name: 'Sách mới' });
    const position = recommendationsHeading.compareDocumentPosition(newBooksHeading);
    expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    expect(screen.getByText('Sách gợi ý 1')).toBeInTheDocument();
    expect(screen.getByText('Sách gợi ý 8')).toBeInTheDocument();
    expect(screen.queryByText('Sách gợi ý 9')).not.toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /Sách gợi ý 1/i }));
    expect(screen.getByTestId('current-location')).toHaveTextContent('/sach/101');
    expect(screen.getByTestId('location-from')).toHaveTextContent('/');
  });

  // FR-17, SCR-02: API gợi ý lỗi hoặc rỗng phải ẩn cả khối (kể cả tiêu đề), không hiện lỗi và không hỏng Sách mới.
  it('ẩn khối Gợi ý cho bạn khi API lỗi hoặc rỗng mà không hỏng Sách mới', async () => {
    globalThis.fetch = vi.fn((url) => {
      if (url.startsWith('/api/books')) {
        return Promise.resolve(createJsonResponse(SAMPLE_NEW_BOOKS));
      }
      if (url.startsWith('/api/me/recommendations')) {
        return Promise.resolve(
          createJsonResponse({ status: 500, code: 'INTERNAL_ERROR', message: 'Lỗi gợi ý' }, 500),
        );
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    const { unmount } = renderHomePage(READER_ONE_AUTH);

    await waitFor(() => {
      expect(screen.getByText('Dế Mèn Phiêu Lưu Ký')).toBeInTheDocument();
    });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(screen.queryByRole('heading', { name: 'Gợi ý cho bạn' })).not.toBeInTheDocument();
    expect(screen.queryByText('Lỗi gợi ý')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    unmount();

    globalThis.fetch = vi.fn((url) => {
      if (url.startsWith('/api/books')) {
        return Promise.resolve(createJsonResponse(SAMPLE_NEW_BOOKS));
      }
      if (url.startsWith('/api/me/recommendations')) {
        return Promise.resolve(createJsonResponse([]));
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    renderHomePage(READER_ONE_AUTH);

    await waitFor(() => {
      expect(screen.getByText('Dế Mèn Phiêu Lưu Ký')).toBeInTheDocument();
    });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(screen.queryByRole('heading', { name: 'Gợi ý cho bạn' })).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  // FR-17, SCR-02: hủy yêu cầu khi đổi người dùng/rời trang, bỏ qua phản hồi cũ về muộn và ẩn gợi ý khi đổi người hoặc đăng xuất.
  it('hủy yêu cầu cũ, bỏ phản hồi muộn và ẩn gợi ý khi đổi người hoặc đăng xuất', async () => {
    const recommendationRequests = [];
    const fetchMock = vi.fn((url, options) => {
      if (url.startsWith('/api/books')) {
        return Promise.resolve(createJsonResponse(SAMPLE_NEW_BOOKS));
      }
      if (url.startsWith('/api/me/recommendations')) {
        return new Promise((resolve) => {
          recommendationRequests.push({ resolve, signal: options?.signal });
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });
    globalThis.fetch = fetchMock;

    const { rerender, unmount } = renderHomePage(READER_ONE_AUTH);

    await waitFor(() => {
      expect(recommendationRequests).toHaveLength(1);
    });

    rerender(<HomePageTestTree authValue={READER_TWO_AUTH} />);

    await waitFor(() => {
      expect(recommendationRequests).toHaveLength(2);
    });
    expect(recommendationRequests[0].signal.aborted).toBe(true);
    expect(recommendationRequests[1].signal.aborted).toBe(false);

    recommendationRequests[1].resolve(
      createJsonResponse([createSampleBook(201, 'Gợi ý cho Trần Bình')]),
    );

    await waitFor(() => {
      expect(screen.getByText('Gợi ý cho Trần Bình')).toBeInTheDocument();
    });

    recommendationRequests[0].resolve(
      createJsonResponse([createSampleBook(101, 'Gợi ý cho Nguyễn An')]),
    );
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(screen.getByText('Gợi ý cho Trần Bình')).toBeInTheDocument();
    expect(screen.queryByText('Gợi ý cho Nguyễn An')).not.toBeInTheDocument();

    // Đổi người dùng khi đã có dữ liệu hiển thị phải ẩn ngay gợi ý của người trước.
    rerender(<HomePageTestTree authValue={READER_ONE_AUTH} />);

    expect(screen.queryByRole('heading', { name: 'Gợi ý cho bạn' })).not.toBeInTheDocument();
    expect(screen.queryByText('Gợi ý cho Trần Bình')).not.toBeInTheDocument();

    await waitFor(() => {
      expect(recommendationRequests).toHaveLength(3);
    });
    recommendationRequests[2].resolve(
      createJsonResponse([createSampleBook(102, 'Gợi ý mới cho Nguyễn An')]),
    );

    await waitFor(() => {
      expect(screen.getByText('Gợi ý mới cho Nguyễn An')).toBeInTheDocument();
    });

    // Đăng xuất phải ẩn ngay gợi ý và không gọi thêm API.
    rerender(<HomePageTestTree authValue={GUEST_AUTH_STATE} />);

    expect(screen.queryByRole('heading', { name: 'Gợi ý cho bạn' })).not.toBeInTheDocument();
    expect(screen.queryByText('Gợi ý mới cho Nguyễn An')).not.toBeInTheDocument();
    expect(recommendationRequests).toHaveLength(3);

    // Đăng nhập lại rồi rời trang khi đang tải -> hủy yêu cầu bằng AbortController.
    rerender(<HomePageTestTree authValue={READER_TWO_AUTH} />);

    await waitFor(() => {
      expect(recommendationRequests).toHaveLength(4);
    });
    expect(recommendationRequests[3].signal.aborted).toBe(false);

    unmount();
    expect(recommendationRequests[3].signal.aborted).toBe(true);
  });

  // FR-23, SCR-02: đổi họ tên ở hồ sơ chỉ cập nhật account.reader.fullName mà không đổi tên tài khoản từ token, nên lời chào trang chủ phải ưu tiên họ tên hồ sơ.
  it('hiện họ tên hồ sơ trong lời chào khi họ tên hồ sơ khác tên tài khoản', async () => {
    globalThis.fetch = vi.fn((url) => {
      if (url.startsWith('/api/books')) {
        return Promise.resolve(createJsonResponse(SAMPLE_NEW_BOOKS));
      }
      if (url.startsWith('/api/me/recommendations')) {
        return Promise.resolve(createJsonResponse([]));
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    renderHomePage({
      ...GUEST_AUTH_STATE,
      isAuthenticated: true,
      account: {
        id: 'u-1',
        username: 'docgia01',
        fullName: 'Tên từ tài khoản',
        reader: { id: 12, fullName: 'Tên trong hồ sơ' },
      },
      user: {
        id: 'u-1',
        username: 'docgia01',
        fullName: 'Tên từ tài khoản',
        roles: ['READER'],
      },
    });

    const heading = screen.getByRole('heading', { name: 'Xin chào, Tên trong hồ sơ' });
    expect(heading).toBeInTheDocument();
    expect(screen.queryByText(/Tên từ tài khoản/)).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Dế Mèn Phiêu Lưu Ký')).toBeInTheDocument();
    });
  });

  // FR-23, SCR-02: tài khoản không có hồ sơ độc giả dùng tên tài khoản trong lời chào; khách chưa đăng nhập vẫn thấy lời chào chung.
  it('hiện tên tài khoản khi không có hồ sơ độc giả và giữ lời chào khách', async () => {
    globalThis.fetch = vi.fn((url) => {
      if (url.startsWith('/api/books')) {
        return Promise.resolve(createJsonResponse(SAMPLE_NEW_BOOKS));
      }
      if (url.startsWith('/api/me/recommendations')) {
        return Promise.resolve(createJsonResponse([]));
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    const { unmount } = renderHomePage({
      ...GUEST_AUTH_STATE,
      isAuthenticated: true,
      account: {
        id: 'u-2',
        username: 'admin01',
        fullName: 'Quản trị viên A',
        reader: null,
      },
      user: {
        id: 'u-2',
        username: 'admin01',
        fullName: 'Quản trị viên A',
        roles: ['ADMIN'],
      },
    });

    const accountHeading = screen.getByRole('heading', { name: 'Xin chào, Quản trị viên A' });
    expect(accountHeading).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Dế Mèn Phiêu Lưu Ký')).toBeInTheDocument();
    });
    unmount();

    renderHomePage(GUEST_AUTH_STATE);

    const guestHeading = screen.getByRole('heading', { name: 'Chào mừng đến với Thư viện' });
    expect(guestHeading).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Dế Mèn Phiêu Lưu Ký')).toBeInTheDocument();
    });
  });
});
