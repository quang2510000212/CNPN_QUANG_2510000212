import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { ApiError, resetApiAuth, setForbiddenMutationHandler } from '../../api/apiClient';
import { GUEST_AUTH_STATE } from '../../auth/authContext';
import { AuthProvider } from '../../auth/AuthProvider';
import { ApiFeedbackBridge } from '../../components/ApiFeedbackBridge';
import { AppLayout } from '../../layout/AppLayout';
import { AccountPage } from '../../pages/AccountPage';
import { appTheme } from '../../theme/themeConfig';

function createJsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => (status === 204 ? '' : JSON.stringify(data)),
  };
}

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function flushMicrotasks() {
  for (let i = 0; i < 10; i += 1) {
    await Promise.resolve();
  }
}

function createAuthenticatedUser(overrides = {}) {
  return {
    ...GUEST_AUTH_STATE,
    isAuthenticated: true,
    account: {
      id: 'u-1',
      username: 'docgia01',
      email: 'docgia01@example.com',
      fullName: 'Nguyễn An',
      roles: ['READER'],
      permissions: ['LOAN_VIEW_OWN'],
      reader: {
        id: 12,
        cardNumber: 'DG000012',
        fullName: 'Nguyễn An',
        email: 'docgia01@example.com',
        phone: '0901234567',
        type: 'STUDENT',
        cardExpiryDate: '2099-12-31',
        status: 'ACTIVE',
      },
    },
    user: {
      id: 'u-1',
      username: 'docgia01',
      email: 'docgia01@example.com',
      fullName: 'Nguyễn An',
      roles: ['READER'],
    },
    permissions: ['LOAN_VIEW_OWN'],
    ...overrides,
  };
}

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location-probe">{`${location.pathname}${location.search}`}</div>;
}

function buildAppTree({ initialPath = '/tai-khoan', authValue = createAuthenticatedUser() } = {}) {
  return (
    <ConfigProvider
      locale={viVN}
      theme={{ ...appTheme, token: { ...appTheme.token, motion: false } }}
    >
      <AntdApp>
        <ApiFeedbackBridge />
        <AuthProvider value={authValue}>
          <MemoryRouter initialEntries={[initialPath]}>
            <AppLayout>
              <LocationProbe />
              <Routes>
                <Route path="/tai-khoan" element={<AccountPage />} />
                <Route path="/" element={<div>Trang chủ</div>} />
              </Routes>
            </AppLayout>
          </MemoryRouter>
        </AuthProvider>
      </AntdApp>
    </ConfigProvider>
  );
}

function renderWithAppLayout(options = {}) {
  return render(buildAppTree(options));
}

function makeNotification(id, overrides = {}) {
  return {
    id,
    type: 'DUE_SOON',
    title: `Thông báo số ${id}`,
    content: `Nội dung thông báo số ${id}`,
    createdAt: '2027-01-15T09:30:00+07:00',
    read: false,
    ...overrides,
  };
}

describe('Thông báo ở header và trang Tài khoản (FR-40, SCR-05)', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    vi.useRealTimers();
    globalThis.fetch = originalFetch;
    setForbiddenMutationHandler(null);
    resetApiAuth();
    vi.restoreAllMocks();
  });

  // FR-40: khách chưa đăng nhập không thấy chuông thông báo và không gọi bất kỳ API thông báo nào, kể cả khi focus, đổi tab hoặc qua chu kỳ 60 giây.
  it('khách không thấy chuông và không gọi bất kỳ API thông báo nào', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock;

    renderWithAppLayout({
      initialPath: '/',
      authValue: { ...GUEST_AUTH_STATE, isAuthenticated: false },
    });

    expect(screen.queryByRole('button', { name: /Thông báo/i })).not.toBeInTheDocument();

    await act(async () => {
      window.dispatchEvent(new Event('focus'));
      document.dispatchEvent(new Event('visibilitychange'));
      await vi.advanceTimersByTimeAsync(120000);
    });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  // FR-40, SCR-05: Badge hiển thị "99+" khi số chưa đọc vượt 99, nút chuông có aria-label nêu đúng số chưa đọc và đổi về "Thông báo" khi về 0.
  it('hiển thị Badge 99+ khi quá 99 chưa đọc và aria-label phản ánh đúng số chưa đọc', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(createJsonResponse({ count: 120 }))
      .mockResolvedValueOnce(createJsonResponse({ count: 0 }));
    globalThis.fetch = fetchMock;

    renderWithAppLayout({ initialPath: '/' });

    const bellButton = await screen.findByRole('button', { name: 'Thông báo, 120 chưa đọc' });
    expect(bellButton).toBeInTheDocument();
    expect(within(bellButton).getByText('99+')).toBeInTheDocument();

    fireEvent(window, new Event('focus'));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Thông báo' })).toBeInTheDocument();
    });
    expect(screen.queryByText('99+')).not.toBeInTheDocument();
  });

  // FR-40: lỗi tải số chưa đọc phải im lặng và giữ nguyên số cũ; tải lại theo focus, visibilitychange và mỗi 60 giây chỉ khi trang đang hiện.
  it('lỗi tải số giữ số cũ im lặng và chỉ tải định kỳ 60 giây khi trang đang hiện', async () => {
    vi.useFakeTimers();
    const visibilitySpy = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(createJsonResponse({ count: 4 }))
      .mockResolvedValueOnce(
        createJsonResponse(
          { status: 500, code: 'INTERNAL_ERROR', message: 'Lỗi máy chủ không được hiện' },
          500,
        ),
      )
      .mockResolvedValueOnce(createJsonResponse({ count: 6 }));
    globalThis.fetch = fetchMock;

    renderWithAppLayout({ initialPath: '/' });

    await act(async () => {
      await flushMicrotasks();
    });
    expect(screen.getByRole('button', { name: 'Thông báo, 4 chưa đọc' })).toBeInTheDocument();

    // Khi trang đang ẩn, chu kỳ 60 giây không gọi API.
    visibilitySpy.mockReturnValue('hidden');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60000);
      await flushMicrotasks();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Khi trang hiện lại và qua 60 giây, gọi API nhưng gặp lỗi 500 -> im lặng giữ nguyên số 4.
    visibilitySpy.mockReturnValue('visible');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60000);
      await flushMicrotasks();
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('button', { name: 'Thông báo, 4 chưa đọc' })).toBeInTheDocument();
    expect(screen.queryByText('Lỗi máy chủ không được hiện')).not.toBeInTheDocument();

    // Khi quay lại cửa sổ (visibilitychange -> visible), tải lại thành công lên 6.
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
      await flushMicrotasks();
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(screen.getByRole('button', { name: 'Thông báo, 6 chưa đọc' })).toBeInTheDocument();
  });

  // FR-40, SCR-05: chuông và tab Thông báo dùng chung context nên đánh dấu đã đọc ở chuông phải cập nhật lạc quan ngay ở tab và Badge, chặn bấm đúp, không bị phản hồi cũ tải số ghi đè.
  it('đánh dấu đã đọc ở chuông cập nhật ngay tab Thông báo và Badge, chặn bấm đúp và không bị số cũ về muộn ghi đè', async () => {
    const user = userEvent.setup({ delay: null });
    const staleUnreadDeferred = createDeferred();
    const markReadDeferred = createDeferred();

    const pageItems = [
      makeNotification(1, {
        title: 'Sách sắp đến hạn',
        content: 'Cuốn Lập trình sạch còn 2 ngày đến hạn.',
        read: false,
      }),
      makeNotification(2, {
        title: 'Sách đặt trước sẵn sàng',
        content: 'Vui lòng đến nhận sách trong 3 ngày.',
        read: false,
      }),
    ];

    let unreadCallIndex = 0;
    const fetchMock = vi.fn((url, options = {}) => {
      const method = options.method || 'GET';
      if (url === '/api/me/notifications/unread-count' && method === 'GET') {
        unreadCallIndex += 1;
        if (unreadCallIndex === 1) {
          return Promise.resolve(createJsonResponse({ count: 2 }));
        }
        // Lần gọi khi mở khung trả về muộn sau lúc người dùng bấm đánh dấu đã đọc.
        return staleUnreadDeferred.promise;
      }
      if (url === '/api/me/notifications?page=0&size=10' && method === 'GET') {
        return Promise.resolve(
          createJsonResponse({
            items: pageItems,
            page: 0,
            size: 10,
            totalItems: 2,
            totalPages: 1,
          }),
        );
      }
      if (url === '/api/me/notifications/1/read' && method === 'POST') {
        return markReadDeferred.promise;
      }
      return Promise.reject(new Error(`Unexpected request: ${method} ${url}`));
    });
    globalThis.fetch = fetchMock;

    renderWithAppLayout({ initialPath: '/tai-khoan?tab=thong-bao' });

    const tabPanel = screen.getByRole('tabpanel');
    await waitFor(() => {
      expect(within(tabPanel).getByText('Sách sắp đến hạn')).toBeInTheDocument();
      expect(within(tabPanel).getAllByText('15/01/2027 09:30')).toHaveLength(2);
    });

    const bellButton = await screen.findByRole('button', { name: 'Thông báo, 2 chưa đọc' });
    await user.click(bellButton);

    const dialog = await screen.findByRole('dialog', { name: 'Khung thông báo' });
    const markButtonInBell = await within(dialog).findByRole('button', {
      name: 'Đánh dấu đã đọc: Sách sắp đến hạn',
    });

    // Bấm đúp liên tiếp chỉ gửi 1 yêu cầu POST.
    fireEvent.click(markButtonInBell);
    fireEvent.click(markButtonInBell);

    // Cập nhật lạc quan ngay lập tức ở cả Badge và tab Thông báo dù POST chưa hoàn tất.
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Thông báo, 1 chưa đọc' })).toBeInTheDocument();
      expect(
        within(tabPanel).queryByRole('button', { name: 'Đánh dấu đã đọc: Sách sắp đến hạn' }),
      ).not.toBeInTheDocument();
      expect(within(tabPanel).getAllByText('Đã đọc')).toHaveLength(1);
    });

    const postCalls = fetchMock.mock.calls.filter(
      ([url, opts]) => url === '/api/me/notifications/1/read' && opts?.method === 'POST',
    );
    expect(postCalls).toHaveLength(1);

    // Phản hồi tải số chưa đọc cũ (count: 2) về muộn không được ghi đè số lạc quan (1).
    staleUnreadDeferred.resolve(createJsonResponse({ count: 2 }));
    await act(async () => {
      await flushMicrotasks();
    });
    expect(screen.getByRole('button', { name: 'Thông báo, 1 chưa đọc' })).toBeInTheDocument();

    markReadDeferred.resolve(createJsonResponse(undefined, 204));
    await act(async () => {
      await flushMicrotasks();
    });
    expect(screen.getByRole('button', { name: 'Thông báo, 1 chưa đọc' })).toBeInTheDocument();
  });

  // FR-40, FR-04: khi đánh dấu đã đọc gặp lỗi phải trả lại trạng thái cũ và hiện nguyên văn message cùng mọi phần tử errors; lỗi 403 không báo trùng hai lần.
  it('trả lại trạng thái cũ và báo đủ lỗi khi đánh dấu đã đọc thất bại, không báo trùng khi 403', async () => {
    const user = userEvent.setup({ delay: null });
    const items = [makeNotification(10, { title: 'Nhắc quá hạn', read: false })];
    let markAttempt = 0;

    const fetchMock = vi.fn((url, options = {}) => {
      const method = options.method || 'GET';
      if (url === '/api/me/notifications/unread-count' && method === 'GET') {
        return Promise.resolve(createJsonResponse({ count: 1 }));
      }
      if (url === '/api/me/notifications?page=0&size=10' && method === 'GET') {
        return Promise.resolve(
          createJsonResponse({
            items,
            page: 0,
            size: 10,
            totalItems: 1,
            totalPages: 1,
          }),
        );
      }
      if (url === '/api/me/notifications/10/read' && method === 'POST') {
        markAttempt += 1;
        if (markAttempt === 1) {
          return Promise.resolve(
            createJsonResponse(
              {
                status: 400,
                code: 'NOTIFICATION_ERROR',
                message: 'Không cập nhật được thông báo',
                errors: [
                  { field: null, code: 'E1', message: 'Lý do chi tiết 1' },
                  { field: null, code: 'E2', message: 'Lý do chi tiết 2' },
                ],
              },
              400,
            ),
          );
        }
        return Promise.resolve(
          createJsonResponse(
            {
              status: 403,
              code: 'FORBIDDEN',
              message: 'Bạn không có quyền thao tác thông báo này.',
              errors: [],
            },
            403,
          ),
        );
      }
      return Promise.reject(new Error(`Unexpected request: ${method} ${url}`));
    });
    globalThis.fetch = fetchMock;

    renderWithAppLayout({ initialPath: '/tai-khoan?tab=thong-bao' });

    const tabPanel = screen.getByRole('tabpanel');
    const markButton = await within(tabPanel).findByRole('button', {
      name: 'Đánh dấu đã đọc: Nhắc quá hạn',
    });
    await screen.findByRole('button', { name: 'Thông báo, 1 chưa đọc' });

    await user.click(markButton);

    await waitFor(() => {
      expect(
        screen.getByText('Không cập nhật được thông báo: Lý do chi tiết 1; Lý do chi tiết 2'),
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Thông báo, 1 chưa đọc' })).toBeInTheDocument();
      expect(
        within(tabPanel).getByRole('button', { name: 'Đánh dấu đã đọc: Nhắc quá hạn' }),
      ).toBeInTheDocument();
      expect(within(tabPanel).getByText('Chưa đọc')).toBeInTheDocument();
    });

    await user.click(
      within(tabPanel).getByRole('button', { name: 'Đánh dấu đã đọc: Nhắc quá hạn' }),
    );

    await waitFor(() => {
      expect(screen.getAllByText('Bạn không có quyền thao tác thông báo này.')).toHaveLength(1);
      expect(screen.getByRole('button', { name: 'Thông báo, 1 chưa đọc' })).toBeInTheDocument();
      expect(within(tabPanel).getByText('Chưa đọc')).toBeInTheDocument();
    });
  });

  // FR-40: "Đánh dấu tất cả đã đọc" tải lại số và danh sách sau khi server thành công, nên thông báo mới tới không bị coi là đã đọc.
  it('tải lại số và danh sách sau khi đánh dấu tất cả đã đọc để thông báo mới tới vẫn ở trạng thái chưa đọc', async () => {
    const user = userEvent.setup({ delay: null });
    let hasMarkedAll = false;

    const fetchMock = vi.fn((url, options = {}) => {
      const method = options.method || 'GET';
      if (url === '/api/me/notifications/unread-count' && method === 'GET') {
        return Promise.resolve(createJsonResponse({ count: hasMarkedAll ? 1 : 2 }));
      }
      if (url === '/api/me/notifications?page=0&size=10' && method === 'GET') {
        const items = hasMarkedAll
          ? [
              makeNotification(3, { title: 'Thông báo mới vừa đến', read: false }),
              makeNotification(2, { title: 'Thông báo cũ 2', read: true }),
              makeNotification(1, { title: 'Thông báo cũ 1', read: true }),
            ]
          : [
              makeNotification(2, { title: 'Thông báo cũ 2', read: false }),
              makeNotification(1, { title: 'Thông báo cũ 1', read: false }),
            ];
        return Promise.resolve(
          createJsonResponse({
            items,
            page: 0,
            size: 10,
            totalItems: items.length,
            totalPages: 1,
          }),
        );
      }
      if (url === '/api/me/notifications/read-all' && method === 'POST') {
        hasMarkedAll = true;
        return Promise.resolve(createJsonResponse(undefined, 204));
      }
      return Promise.reject(new Error(`Unexpected request: ${method} ${url}`));
    });
    globalThis.fetch = fetchMock;

    renderWithAppLayout({ initialPath: '/tai-khoan?tab=thong-bao' });

    const tabPanel = screen.getByRole('tabpanel');
    await within(tabPanel).findByText('Thông báo cũ 1');
    await screen.findByRole('button', { name: 'Thông báo, 2 chưa đọc' });

    await user.click(within(tabPanel).getByRole('button', { name: 'Đánh dấu tất cả đã đọc' }));

    await waitFor(() => {
      expect(within(tabPanel).getByText('Thông báo mới vừa đến')).toBeInTheDocument();
      expect(
        within(tabPanel).getByRole('button', { name: 'Đánh dấu đã đọc: Thông báo mới vừa đến' }),
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Thông báo, 1 chưa đọc' })).toBeInTheDocument();
    });
  });

  // FR-40, SCR-05: tab lấy từ URL (?tab=thong-bao; giá trị khác là Hồ sơ), bấm "Xem tất cả" đóng khung và mở đúng tab, phân trang 10 dòng phía server, và mở được ngay cả khi tải hồ sơ lỗi hoặc không có hồ sơ độc giả.
  it('đọc tab từ URL, điều hướng từ Xem tất cả, phân trang 10 dòng và dùng được khi hồ sơ lỗi hoặc không có hồ sơ độc giả', async () => {
    const user = userEvent.setup({ delay: null });

    const page0Items = Array.from({ length: 10 }, (_, index) =>
      makeNotification(index + 1, { title: `Trang 1 mục ${index + 1}`, read: index > 0 }),
    );
    const page1Items = [makeNotification(11, { title: 'Trang 2 mục 11', read: false })];

    const fetchMock = vi.fn((url, options = {}) => {
      const method = options.method || 'GET';
      if (url === '/api/me/notifications/unread-count' && method === 'GET') {
        return Promise.resolve(createJsonResponse({ count: 2 }));
      }
      if (url === '/api/me/notifications?page=0&size=10' && method === 'GET') {
        return Promise.resolve(
          createJsonResponse({
            items: page0Items,
            page: 0,
            size: 10,
            totalItems: 11,
            totalPages: 2,
          }),
        );
      }
      if (url === '/api/me/notifications?page=1&size=10' && method === 'GET') {
        return Promise.resolve(
          createJsonResponse({
            items: page1Items,
            page: 1,
            size: 10,
            totalItems: 11,
            totalPages: 2,
          }),
        );
      }
      return Promise.reject(new Error(`Unexpected request: ${method} ${url}`));
    });
    globalThis.fetch = fetchMock;

    // Tài khoản lỗi tải hồ sơ (account = null, accountError != null) và ?tab=khac -> mặc định Hồ sơ, nhưng vẫn chọn được Thông báo.
    renderWithAppLayout({
      initialPath: '/tai-khoan?tab=khong-hop-le',
      authValue: createAuthenticatedUser({
        account: null,
        accountError: new ApiError({
          status: 500,
          code: 'INTERNAL_ERROR',
          message: 'Lỗi tải hồ sơ',
        }),
      }),
    });

    expect(screen.getByRole('tab', { name: 'Hồ sơ' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Không thể tải thông tin tài khoản')).toBeInTheDocument();

    // Mở chuông và bấm "Xem tất cả" -> tới /tai-khoan?tab=thong-bao và đóng khung.
    const bellButton = await screen.findByRole('button', { name: 'Thông báo, 2 chưa đọc' });
    await user.click(bellButton);
    const dialog = await screen.findByRole('dialog', { name: 'Khung thông báo' });
    await user.click(within(dialog).getByRole('link', { name: 'Xem tất cả' }));

    await waitFor(() => {
      expect(screen.getByTestId('location-probe')).toHaveTextContent('/tai-khoan?tab=thong-bao');
      expect(screen.queryByRole('dialog', { name: 'Khung thông báo' })).not.toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Thông báo' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
    });

    const tabPanel = screen.getByRole('tabpanel');
    await within(tabPanel).findByText('Trang 1 mục 1');

    // Chuyển sang trang 2 gọi đúng page=1&size=10 phía server.
    await user.click(within(tabPanel).getByTitle('2'));

    await waitFor(() => {
      expect(within(tabPanel).getByText('Trang 2 mục 11')).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/me/notifications?page=1&size=10',
      expect.objectContaining({ method: 'GET' }),
    );
  });

  // FR-40, SCR-05: hiển thị trạng thái rỗng "Chưa có thông báo", lỗi tải kèm "Thử lại" (đủ message + errors), 403 dùng ApiErrorState, và xóa dữ liệu cũ khi đổi người dùng.
  it('hiển thị rỗng, lỗi tải có Thử lại, 403 khi tải và xóa dữ liệu cũ khi đổi người dùng', async () => {
    const user = userEvent.setup({ delay: null });
    let listCallCount = 0;
    let isSecondUser = false;

    const fetchMock = vi.fn((url, options = {}) => {
      const method = options.method || 'GET';
      if (url === '/api/me/notifications/unread-count' && method === 'GET') {
        return Promise.resolve(createJsonResponse({ count: isSecondUser ? 0 : 5 }));
      }
      if (url === '/api/me/notifications?page=0&size=10' && method === 'GET') {
        listCallCount += 1;
        if (listCallCount === 1) {
          return Promise.resolve(
            createJsonResponse(
              {
                status: 500,
                code: 'INTERNAL_ERROR',
                message: 'Không tải được dữ liệu thông báo',
                errors: [{ field: null, code: 'DB_DOWN', message: 'CSDL tạm gián đoạn' }],
              },
              500,
            ),
          );
        }
        if (listCallCount === 2) {
          return Promise.resolve(
            createJsonResponse({ items: [], page: 0, size: 10, totalItems: 0, totalPages: 0 }),
          );
        }
        return Promise.resolve(
          createJsonResponse(
            { status: 403, code: 'FORBIDDEN', message: 'Bị chặn truy cập', errors: [] },
            403,
          ),
        );
      }
      return Promise.reject(new Error(`Unexpected request: ${method} ${url}`));
    });
    globalThis.fetch = fetchMock;

    const { rerender } = renderWithAppLayout({
      initialPath: '/tai-khoan?tab=thong-bao',
      authValue: createAuthenticatedUser(),
    });

    const tabPanel = screen.getByRole('tabpanel');
    await waitFor(() => {
      expect(
        within(tabPanel).getByText('Không tải được dữ liệu thông báo: CSDL tạm gián đoạn'),
      ).toBeInTheDocument();
    });

    await user.click(within(tabPanel).getByRole('button', { name: 'Thử lại' }));
    await waitFor(() => {
      expect(within(tabPanel).getByText('Chưa có thông báo')).toBeInTheDocument();
    });
    await screen.findByRole('button', { name: 'Thông báo, 5 chưa đọc' });

    // Đổi sang người dùng khác -> xóa số chưa đọc cũ (5 -> 0) và tải dữ liệu mới (403 -> ApiErrorState).
    isSecondUser = true;
    rerender(
      buildAppTree({
        initialPath: '/tai-khoan?tab=thong-bao',
        authValue: createAuthenticatedUser({
          account: {
            id: 'u-2',
            username: 'admin',
            email: 'admin@example.com',
            fullName: 'Quản trị',
            roles: ['ADMIN'],
            permissions: ['ROLE_MANAGE'],
            reader: null,
          },
          user: {
            id: 'u-2',
            username: 'admin',
            email: 'admin@example.com',
            fullName: 'Quản trị',
            roles: ['ADMIN'],
          },
        }),
      }),
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Thông báo' })).toBeInTheDocument();
      expect(within(tabPanel).getByText('403')).toBeInTheDocument();
    });
  });
});
