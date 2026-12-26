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
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { GUEST_AUTH_STATE } from '../auth/authContext';
import { AuthProvider } from '../auth/AuthProvider';
import { useReservationEligibility } from '../hooks/useReservationEligibility';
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

function createReaderAuthState(permissions = []) {
  return {
    ...GUEST_AUTH_STATE,
    isAuthenticated: true,
    permissions,
    account: {
      id: 'u-reader',
      username: 'docgia01',
      email: 'docgia01@example.com',
      fullName: 'Nguyễn An',
      roles: ['READER'],
      permissions,
      reader: null,
    },
    user: {
      id: 'u-reader',
      username: 'docgia01',
      email: 'docgia01@example.com',
      fullName: 'Nguyễn An',
      roles: ['READER'],
    },
  };
}

function renderBookDetail(initialEntry, authValue = GUEST_AUTH_STATE) {
  return render(
    <ConfigProvider
      locale={viVN}
      theme={{ ...appTheme, token: { ...appTheme.token, motion: false } }}
    >
      <AntdApp>
        <AuthProvider value={authValue}>
          <MemoryRouter initialEntries={[initialEntry]}>
            <Routes>
              <Route path="/sach/:id" element={<BookDetailPage />} />
              <Route path="/tra-cuu" element={<LocationProbe />} />
              <Route path="/" element={<LocationProbe />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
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

  // FR-16, FR-30, SCR-04: hiển thị đủ thông tin sách, định dạng giá, "n/m bản sẵn sàng", khối sách tương tự và không hiện nút Đặt trước khi còn sách.
  it('hiển thị chi tiết sách, n/m bản sẵn sàng, sách tương tự và ẩn nút Đặt trước', async () => {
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

  // FR-30, FR-05, SCR-04: khách chưa đăng nhập và người thiếu quyền RESERVATION_OWN xem sách đã hết không được gọi API kiểm tra điều kiện và không thấy nút Đặt trước.
  it('FR-30: khách và người thiếu quyền không gọi eligibility và không thấy nút', async () => {
    const fetchMock = vi.fn((url) => {
      if (url === '/api/books/20') {
        return Promise.resolve(createJsonResponse(BOOK_TWENTY));
      }
      if (url === '/api/books/20/similar?limit=8') {
        return Promise.resolve(createJsonResponse([]));
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });
    globalThis.fetch = fetchMock;

    const { unmount } = renderBookDetail('/sach/20', GUEST_AUTH_STATE);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Kiến Trúc Vi Dịch Vụ' })).toBeInTheDocument();
    });
    expect(screen.getByText('0/3 bản sẵn sàng')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Đặt trước/i })).not.toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(([url]) => String(url).includes('reservation-eligibility')),
    ).toBe(false);
    unmount();

    fetchMock.mockClear();
    renderBookDetail('/sach/20', createReaderAuthState(['LOAN_VIEW_OWN']));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Kiến Trúc Vi Dịch Vụ' })).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /Đặt trước/i })).not.toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(([url]) => String(url).includes('reservation-eligibility')),
    ).toBe(false);
  });

  // FR-30, SCR-04: sách vẫn còn bản sẵn sàng (availableCopies > 0) thì dù có quyền RESERVATION_OWN cũng không gọi API kiểm tra điều kiện và không hiện nút Đặt trước.
  it('FR-30: còn sách sẵn sàng thì không gọi eligibility và không hiện nút', async () => {
    const fetchMock = vi.fn((url) => {
      if (url === '/api/books/10') {
        return Promise.resolve(createJsonResponse(BOOK_TEN));
      }
      if (url === '/api/books/10/similar?limit=8') {
        return Promise.resolve(createJsonResponse([]));
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });
    globalThis.fetch = fetchMock;

    renderBookDetail('/sach/10', createReaderAuthState(['RESERVATION_OWN']));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Thiết Kế Phần Mềm Sạch' })).toBeInTheDocument();
    });
    expect(screen.getByText('2/5 bản sẵn sàng')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Đặt trước/i })).not.toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(([url]) => String(url).includes('reservation-eligibility')),
    ).toBe(false);
  });

  // FR-30, SCR-04: độc giả đã có đặt trước đang hiệu lực (activeReservation) thì nút đổi thành "Đã đặt trước", vô hiệu và không lặp lại lý do ALREADY_RESERVED.
  it('FR-30: có activeReservation đổi nút thành Đã đặt trước và ẩn ALREADY_RESERVED', async () => {
    globalThis.fetch = vi.fn((url) => {
      if (url === '/api/books/20') {
        return Promise.resolve(createJsonResponse(BOOK_TWENTY));
      }
      if (url === '/api/books/20/similar?limit=8') {
        return Promise.resolve(createJsonResponse([]));
      }
      if (url === '/api/books/20/reservation-eligibility') {
        return Promise.resolve(
          createJsonResponse({
            eligible: false,
            reasons: [{ code: 'ALREADY_RESERVED', message: 'Đã đặt trước sách này' }],
            activeReservation: {
              id: 501,
              book: { id: 20, title: BOOK_TWENTY.title },
              queuePosition: 1,
              status: 'WAITING',
              holdUntil: null,
              createdAt: '2027-01-15T09:00:00+07:00',
            },
          }),
        );
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    renderBookDetail('/sach/20', createReaderAuthState(['RESERVATION_OWN']));

    const reservedButton = await screen.findByRole('button', { name: 'Đã đặt trước' });
    expect(reservedButton).toBeDisabled();
    expect(screen.queryByText('Đã đặt trước sách này')).not.toBeInTheDocument();
  });

  // FR-30, CH-02, CH-05, SCR-04: khi eligible=false không có activeReservation, nút Đặt trước bị vô hiệu và hiển thị mọi lý do nguyên văn từ server ngay dưới nút.
  it('FR-30: eligible=false vô hiệu nút Đặt trước và hiện mọi lý do từ server', async () => {
    globalThis.fetch = vi.fn((url) => {
      if (url === '/api/books/20') {
        return Promise.resolve(createJsonResponse(BOOK_TWENTY));
      }
      if (url === '/api/books/20/similar?limit=8') {
        return Promise.resolve(createJsonResponse([]));
      }
      if (url === '/api/books/20/reservation-eligibility') {
        return Promise.resolve(
          createJsonResponse({
            eligible: false,
            reasons: [
              { code: 'CARD_EXPIRED', message: 'Thẻ đã hết hạn' },
              { code: 'UNPAID_FINE', message: 'Còn khoản phạt chưa đóng' },
              { code: 'HAS_OVERDUE_LOAN', message: 'Đang giữ sách quá hạn' },
            ],
            activeReservation: null,
          }),
        );
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    renderBookDetail('/sach/20', createReaderAuthState(['RESERVATION_OWN']));

    await waitFor(() => {
      expect(screen.getByText('Thẻ đã hết hạn')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'Đặt trước' })).toBeDisabled();
    expect(screen.getByText('Còn khoản phạt chưa đóng')).toBeInTheDocument();
    expect(screen.getByText('Đang giữ sách quá hạn')).toBeInTheDocument();
  });

  // FR-30, SCR-04: đặt trước thành công phải chặn bấm hai lần, hiện thông báo thành công và tải lại eligibility để đổi nút sang "Đã đặt trước".
  it('FR-30: đặt thành công chặn bấm hai lần, báo và đổi nút thành Đã đặt trước', async () => {
    let eligibilityCalls = 0;
    let resolveCreate;
    let createCalls = 0;

    globalThis.fetch = vi.fn((url, options = {}) => {
      if (url === '/api/books/20') {
        return Promise.resolve(createJsonResponse(BOOK_TWENTY));
      }
      if (url === '/api/books/20/similar?limit=8') {
        return Promise.resolve(createJsonResponse([]));
      }
      if (url === '/api/books/20/reservation-eligibility') {
        eligibilityCalls += 1;
        if (eligibilityCalls === 1) {
          return Promise.resolve(
            createJsonResponse({ eligible: true, reasons: [], activeReservation: null }),
          );
        }
        return Promise.resolve(
          createJsonResponse({
            eligible: false,
            reasons: [{ code: 'ALREADY_RESERVED', message: 'Đã đặt trước sách này' }],
            activeReservation: {
              id: 601,
              book: { id: 20, title: BOOK_TWENTY.title },
              queuePosition: 1,
              status: 'WAITING',
              holdUntil: null,
              createdAt: '2027-01-15T10:00:00+07:00',
            },
          }),
        );
      }
      if (url === '/api/me/reservations' && options.method === 'POST') {
        createCalls += 1;
        expect(JSON.parse(options.body)).toEqual({ bookId: 20 });
        return new Promise((resolve) => {
          resolveCreate = resolve;
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    renderBookDetail('/sach/20', createReaderAuthState(['RESERVATION_OWN']));

    const reserveButton = await screen.findByRole('button', { name: 'Đặt trước' });
    await waitFor(() => {
      expect(reserveButton).toBeEnabled();
    });

    fireEvent.click(reserveButton);
    fireEvent.click(reserveButton);

    await waitFor(() => {
      expect(resolveCreate).toBeTypeOf('function');
    });
    expect(createCalls).toBe(1);
    await waitFor(() => {
      expect(reserveButton).toBeDisabled();
      expect(reserveButton).toHaveClass('ant-btn-loading');
    });

    await act(async () => {
      resolveCreate(
        createJsonResponse(
          {
            id: 601,
            book: { id: 20, title: BOOK_TWENTY.title },
            queuePosition: 1,
            status: 'WAITING',
            holdUntil: null,
            createdAt: '2027-01-15T10:00:00+07:00',
          },
          201,
        ),
      );
    });

    expect(await screen.findByText('Đã đặt trước sách')).toBeInTheDocument();
    const reservedButton = await screen.findByRole('button', { name: 'Đã đặt trước' });
    expect(reservedButton).toBeDisabled();
    expect(eligibilityCalls).toBe(2);
    expect(createCalls).toBe(1);
  });

  // FR-30, FR-04, SCR-04: lỗi RESERVE_NOT_ALLOWED hiện nguyên văn message và mọi errors, tải lại eligibility và làm mới ngầm sách mà không làm mất thông báo lỗi; lỗi khác hiện mặc định; 403 không báo trùng.
  it('FR-30: RESERVE_NOT_ALLOWED làm mới ngầm sách, lỗi mặc định và 403 không trùng', async () => {
    const user = userEvent.setup({ delay: null });
    let bookCalls = 0;
    let eligibilityCalls = 0;

    globalThis.fetch = vi.fn((url, options = {}) => {
      if (url === '/api/books/20') {
        bookCalls += 1;
        if (bookCalls === 1) {
          return Promise.resolve(createJsonResponse(BOOK_TWENTY));
        }
        return Promise.resolve(createJsonResponse({ ...BOOK_TWENTY, availableCopies: 1 }));
      }
      if (url === '/api/books/20/similar?limit=8') {
        return Promise.resolve(createJsonResponse([]));
      }
      if (url === '/api/books/20/reservation-eligibility') {
        eligibilityCalls += 1;
        if (eligibilityCalls === 1) {
          return Promise.resolve(
            createJsonResponse({ eligible: true, reasons: [], activeReservation: null }),
          );
        }
        return Promise.resolve(
          createJsonResponse({
            eligible: false,
            reasons: [
              { code: 'BOOK_AVAILABLE', message: 'Sách còn bản sẵn sàng, không cần đặt trước' },
            ],
            activeReservation: null,
          }),
        );
      }
      if (url === '/api/me/reservations' && options.method === 'POST') {
        return Promise.resolve(
          createJsonResponse(
            {
              status: 400,
              code: 'RESERVE_NOT_ALLOWED',
              message: 'Không thể đặt trước sách này',
              errors: [
                {
                  field: null,
                  code: 'BOOK_AVAILABLE',
                  message: 'Sách còn bản sẵn sàng, không cần đặt trước',
                },
                {
                  field: null,
                  code: 'UNPAID_FINE',
                  message: 'Còn khoản phạt chưa đóng',
                },
              ],
            },
            400,
          ),
        );
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    const { unmount } = renderBookDetail('/sach/20', createReaderAuthState(['RESERVATION_OWN']));

    const reserveButton = await screen.findByRole('button', { name: 'Đặt trước' });
    await waitFor(() => {
      expect(reserveButton).toBeEnabled();
    });

    await user.click(reserveButton);

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Không thể đặt trước sách này')).toBeInTheDocument();
    expect(
      within(alert).getByText('Sách còn bản sẵn sàng, không cần đặt trước'),
    ).toBeInTheDocument();
    expect(within(alert).getByText('Còn khoản phạt chưa đóng')).toBeInTheDocument();

    await waitFor(() => {
      expect(bookCalls).toBe(2);
      expect(screen.getByText('1/3 bản sẵn sàng')).toBeInTheDocument();
    });
    expect(screen.getByRole('heading', { name: 'Kiến Trúc Vi Dịch Vụ' })).toBeInTheDocument();
    expect(screen.getByText('Không thể đặt trước sách này')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Đặt trước' })).not.toBeInTheDocument();
    unmount();

    globalThis.fetch = vi.fn((url, options = {}) => {
      if (url === '/api/books/20') {
        return Promise.resolve(createJsonResponse(BOOK_TWENTY));
      }
      if (url === '/api/books/20/similar?limit=8') {
        return Promise.resolve(createJsonResponse([]));
      }
      if (url === '/api/books/20/reservation-eligibility') {
        return Promise.resolve(
          createJsonResponse({ eligible: true, reasons: [], activeReservation: null }),
        );
      }
      if (url === '/api/me/reservations' && options.method === 'POST') {
        return Promise.resolve(
          createJsonResponse(
            {
              status: 400,
              code: 'READER_PROFILE_REQUIRED',
              message: 'Tài khoản chưa có hồ sơ độc giả',
              errors: [],
            },
            400,
          ),
        );
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    const { unmount: unmountOtherError } = renderBookDetail(
      '/sach/20',
      createReaderAuthState(['RESERVATION_OWN']),
    );
    const otherErrorButton = await screen.findByRole('button', { name: 'Đặt trước' });
    await waitFor(() => {
      expect(otherErrorButton).toBeEnabled();
    });
    await user.click(otherErrorButton);

    const otherAlert = await screen.findByRole('alert');
    expect(within(otherAlert).getByText('Tài khoản chưa có hồ sơ độc giả')).toBeInTheDocument();
    unmountOtherError();

    const forbiddenMessage = 'Bạn không có quyền thực hiện thao tác này.';
    globalThis.fetch = vi.fn((url, options = {}) => {
      if (url === '/api/books/20') {
        return Promise.resolve(createJsonResponse(BOOK_TWENTY));
      }
      if (url === '/api/books/20/similar?limit=8') {
        return Promise.resolve(createJsonResponse([]));
      }
      if (url === '/api/books/20/reservation-eligibility') {
        return Promise.resolve(
          createJsonResponse({ eligible: true, reasons: [], activeReservation: null }),
        );
      }
      if (url === '/api/me/reservations' && options.method === 'POST') {
        return Promise.resolve(
          createJsonResponse({ status: 403, code: 'FORBIDDEN', message: forbiddenMessage }, 403),
        );
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    renderBookDetail('/sach/20', createReaderAuthState(['RESERVATION_OWN']));
    const forbiddenButton = await screen.findByRole('button', { name: 'Đặt trước' });
    await waitFor(() => {
      expect(forbiddenButton).toBeEnabled();
    });

    await user.click(forbiddenButton);

    await waitFor(() => {
      expect(forbiddenButton).toBeEnabled();
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByText(forbiddenMessage)).not.toBeInTheDocument();
  });

  // FR-30, NFR-09, SCR-04: lỗi tải eligibility chỉ hiện lỗi nhỏ kèm "Thử lại" tại chỗ nút, không làm hỏng trang chi tiết sách.
  it('FR-30: lỗi tải eligibility không làm hỏng trang và cho phép bấm Thử lại', async () => {
    const user = userEvent.setup({ delay: null });
    let eligibilityCalls = 0;

    globalThis.fetch = vi.fn((url) => {
      if (url === '/api/books/20') {
        return Promise.resolve(createJsonResponse(BOOK_TWENTY));
      }
      if (url === '/api/books/20/similar?limit=8') {
        return Promise.resolve(createJsonResponse([]));
      }
      if (url === '/api/books/20/reservation-eligibility') {
        eligibilityCalls += 1;
        if (eligibilityCalls === 1) {
          return Promise.resolve(
            createJsonResponse(
              { status: 500, code: 'INTERNAL_ERROR', message: 'Không kiểm tra được lúc này' },
              500,
            ),
          );
        }
        return Promise.resolve(
          createJsonResponse({ eligible: true, reasons: [], activeReservation: null }),
        );
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    renderBookDetail('/sach/20', createReaderAuthState(['RESERVATION_OWN']));

    await waitFor(() => {
      expect(screen.getByText('Không kiểm tra được điều kiện đặt trước')).toBeInTheDocument();
    });
    expect(screen.getByText('Không kiểm tra được lúc này')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Kiến Trúc Vi Dịch Vụ' })).toBeInTheDocument();
    expect(screen.getByText('Tài liệu chuyên sâu về hệ thống phân tán.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Thử lại' }));

    const reserveButton = await screen.findByRole('button', { name: 'Đặt trước' });
    await waitFor(() => {
      expect(reserveButton).toBeEnabled();
    });
    expect(eligibilityCalls).toBe(2);
  });

  // FR-30, SCR-04: đổi sang sách khác không lộ trạng thái eligibility cũ, phản hồi cũ về muộn không ghi đè và hủy yêu cầu khi rời trang.
  it('FR-30: đổi sách không lộ trạng thái cũ, bỏ phản hồi muộn và hủy khi rời trang', async () => {
    let resolveBookTwenty;
    let resolveBookThirty;
    const signals = [];

    globalThis.fetch = vi.fn((url, options = {}) => {
      signals.push(options.signal);
      if (url === '/api/books/20/reservation-eligibility') {
        return new Promise((resolve) => {
          resolveBookTwenty = resolve;
        });
      }
      if (url === '/api/books/30/reservation-eligibility') {
        return new Promise((resolve) => {
          resolveBookThirty = resolve;
        });
      }
      if (url === '/api/books/40/reservation-eligibility') {
        return new Promise(() => {});
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    const { result, rerender, unmount } = renderHook(
      ({ bookId }) => useReservationEligibility(bookId, { enabled: true }),
      { initialProps: { bookId: 20 } },
    );

    await waitFor(() => {
      expect(resolveBookTwenty).toBeTypeOf('function');
    });

    rerender({ bookId: 30 });
    await waitFor(() => {
      expect(resolveBookThirty).toBeTypeOf('function');
    });
    expect(signals[0].aborted).toBe(true);
    expect(result.current.activeReservation).toBeNull();
    expect(result.current.eligible).toBe(false);

    await act(async () => {
      resolveBookThirty(
        createJsonResponse({
          eligible: false,
          reasons: [{ code: 'UNPAID_FINE', message: 'Còn khoản phạt chưa đóng' }],
          activeReservation: null,
        }),
      );
    });

    await waitFor(() => {
      expect(result.current.hasLoaded).toBe(true);
    });
    expect(result.current.reasons).toEqual([
      { code: 'UNPAID_FINE', message: 'Còn khoản phạt chưa đóng' },
    ]);

    await act(async () => {
      resolveBookTwenty(
        createJsonResponse({
          eligible: true,
          reasons: [],
          activeReservation: { id: 99, status: 'WAITING' },
        }),
      );
    });

    expect(result.current.activeReservation).toBeNull();
    expect(result.current.eligible).toBe(false);
    expect(result.current.reasons).toEqual([
      { code: 'UNPAID_FINE', message: 'Còn khoản phạt chưa đóng' },
    ]);

    rerender({ bookId: 40 });
    expect(result.current.hasLoaded).toBe(false);
    expect(result.current.reasons).toEqual([]);
    await waitFor(() => {
      expect(signals).toHaveLength(3);
    });
    const thirdSignal = signals[2];
    unmount();
    expect(thirdSignal.aborted).toBe(true);
  });
});
