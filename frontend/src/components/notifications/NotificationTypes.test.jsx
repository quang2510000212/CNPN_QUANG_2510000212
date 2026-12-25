import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { resetApiAuth, setForbiddenMutationHandler } from '../../api/apiClient';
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

function createAuthValue(permissions = ['LOAN_VIEW_OWN']) {
  return {
    ...GUEST_AUTH_STATE,
    isAuthenticated: true,
    account: {
      id: 'u-1',
      username: 'docgia01',
      email: 'docgia01@example.com',
      fullName: 'Nguyễn An',
      roles: ['READER'],
      permissions,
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
    permissions,
  };
}

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location-probe">{`${location.pathname}${location.search}`}</div>;
}

function renderApp({ initialPath = '/tai-khoan?tab=thong-bao', permissions = ['LOAN_VIEW_OWN'] }) {
  return render(
    <ConfigProvider
      locale={viVN}
      theme={{ ...appTheme, token: { ...appTheme.token, motion: false } }}
    >
      <AntdApp>
        <ApiFeedbackBridge />
        <AuthProvider value={createAuthValue(permissions)}>
          <MemoryRouter initialEntries={[initialPath]}>
            <AppLayout>
              <LocationProbe />
              <Routes>
                <Route path="/" element={<div>Trang chủ</div>} />
                <Route path="/tai-khoan" element={<AccountPage />} />
                <Route
                  path="/sach-cua-toi"
                  element={<div data-testid="my-books-page">Trang sách của tôi</div>}
                />
              </Routes>
            </AppLayout>
          </MemoryRouter>
        </AuthProvider>
      </AntdApp>
    </ConfigProvider>,
  );
}

describe('Loại thông báo và điều hướng theo quyền (FR-41, SCR-05)', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    setForbiddenMutationHandler(null);
    resetApiAuth();
    vi.restoreAllMocks();
  });

  // FR-41: mỗi loại thông báo hiển thị đúng nhãn tiếng Việt, màu và biểu tượng trang trí aria-hidden ở cả khung chuông và tab; loại lạ/thiếu coi như SYSTEM và không có link.
  it('hiển thị đúng nhãn, màu, biểu tượng aria-hidden cho 4 loại và coi loại lạ hoặc thiếu như Hệ thống', async () => {
    const user = userEvent.setup({ delay: null });
    const contractItems = [
      {
        id: 1,
        type: 'DUE_SOON',
        title: 'Nhắc sắp đến hạn',
        content: 'Sách Clean Code còn 2 ngày đến hạn trả.',
        createdAt: '2027-01-15T07:00:00+07:00',
        read: false,
      },
      {
        id: 2,
        type: 'OVERDUE',
        title: 'Sách đã quá hạn',
        content: 'Sách Refactoring đã quá hạn 1 ngày.',
        createdAt: '2027-01-15T07:05:00+07:00',
        read: false,
      },
      {
        id: 3,
        type: 'RESERVATION_READY',
        title: 'Sách đặt trước đã có',
        content: 'Sách Design Patterns đang được giữ đến 18/01/2027.',
        createdAt: '2027-01-15T08:00:00+07:00',
        read: false,
      },
      {
        id: 4,
        type: 'SYSTEM',
        title: 'Bảo trì hệ thống',
        content: 'Thư viện bảo trì lúc 22:00 tối nay.',
        createdAt: '2027-01-15T09:00:00+07:00',
        read: false,
      },
      {
        id: 5,
        type: 'UNKNOWN_FUTURE_TYPE',
        title: 'Thông báo loại mới',
        content: 'Loại chưa định nghĩa phải hiển thị như Hệ thống.',
        createdAt: '2027-01-15T09:10:00+07:00',
        read: true,
      },
      {
        id: 6,
        type: null,
        title: 'Thông báo thiếu loại',
        content: 'Không có trường type cũng hiển thị như Hệ thống.',
        createdAt: '2027-01-15T09:15:00+07:00',
        read: true,
      },
    ];

    globalThis.fetch = vi.fn((url, options = {}) => {
      const method = options.method || 'GET';
      if (url === '/api/me/notifications/unread-count' && method === 'GET') {
        return Promise.resolve(createJsonResponse({ count: 4 }));
      }
      if (url === '/api/me/notifications?page=0&size=10' && method === 'GET') {
        return Promise.resolve(
          createJsonResponse({
            items: contractItems,
            page: 0,
            size: 10,
            totalItems: contractItems.length,
            totalPages: 1,
          }),
        );
      }
      return Promise.reject(new Error(`Unexpected request: ${method} ${url}`));
    });

    renderApp({ initialPath: '/tai-khoan?tab=thong-bao', permissions: ['LOAN_VIEW_OWN'] });

    const tabPanel = screen.getByRole('tabpanel');
    await within(tabPanel).findByText('Nhắc sắp đến hạn');

    function assertNotificationTypes(container) {
      const dueSoonTag = within(container).getByText('Sắp đến hạn').closest('.ant-tag');
      const overdueTag = within(container).getByText('Quá hạn').closest('.ant-tag');
      const readyTag = within(container)
        .getByText('Sách đặt trước đã sẵn sàng')
        .closest('.ant-tag');
      const systemTags = within(container)
        .getAllByText('Hệ thống')
        .map((node) => node.closest('.ant-tag'));

      expect(dueSoonTag).toHaveClass('ant-tag-warning');
      expect(overdueTag).toHaveClass('ant-tag-error');
      expect(readyTag).toHaveClass('ant-tag-success');
      expect(systemTags).toHaveLength(3);
      systemTags.forEach((tag) => {
        expect(tag).toHaveClass('ant-tag-processing');
      });

      const decorativeIcons = container.querySelectorAll('.notification-item-type .anticon');
      expect(decorativeIcons).toHaveLength(6);
      decorativeIcons.forEach((icon) => {
        expect(icon).toHaveAttribute('aria-hidden', 'true');
      });

      // Không lồng nút trong link hoặc nút trong nút.
      expect(container.querySelectorAll('a button, button button, button a')).toHaveLength(0);

      // DUE_SOON, OVERDUE, RESERVATION_READY có link tới /sach-cua-toi; SYSTEM và loại lạ/thiếu không có link.
      const dueSoonLink = within(container).getByRole('link', { name: /Nhắc sắp đến hạn/ });
      const overdueLink = within(container).getByRole('link', { name: /Sách đã quá hạn/ });
      const readyLink = within(container).getByRole('link', { name: /Sách đặt trước đã có/ });

      expect(dueSoonLink).toHaveAttribute('href', '/sach-cua-toi');
      expect(overdueLink).toHaveAttribute('href', '/sach-cua-toi');
      expect(readyLink).toHaveAttribute('href', '/sach-cua-toi');
      expect(
        within(container).queryByRole('link', { name: /Bảo trì hệ thống/ }),
      ).not.toBeInTheDocument();
      expect(
        within(container).queryByRole('link', { name: /Thông báo loại mới/ }),
      ).not.toBeInTheDocument();
      expect(
        within(container).queryByRole('link', { name: /Thông báo thiếu loại/ }),
      ).not.toBeInTheDocument();
    }

    assertNotificationTypes(tabPanel);

    const bellButton = await screen.findByRole('button', { name: 'Thông báo, 4 chưa đọc' });
    await user.click(bellButton);
    const dialog = await screen.findByRole('dialog', { name: 'Khung thông báo' });
    await within(dialog).findByText('Nhắc sắp đến hạn');

    assertNotificationTypes(dialog);
  });

  // FR-41: khi có LOAN_VIEW_OWN, bấm thông báo DUE_SOON trong tab phải chuyển sang /sach-cua-toi và vẫn hoàn tất POST đánh dấu đã đọc dù NotificationsTab đã unmount.
  it('chuyển tới /sach-cua-toi và vẫn hoàn tất POST đánh dấu đã đọc sau khi NotificationsTab unmount', async () => {
    const user = userEvent.setup({ delay: null });
    const markReadDeferred = createDeferred();
    const items = [
      {
        id: 101,
        type: 'DUE_SOON',
        title: 'Sách sắp đến hạn trả',
        content: 'Cuốn Clean Code còn 2 ngày.',
        createdAt: '2027-01-15T07:00:00+07:00',
        read: false,
      },
      {
        id: 102,
        type: 'SYSTEM',
        title: 'Thông báo hệ thống',
        content: 'Giờ mở cửa dịp lễ.',
        createdAt: '2027-01-15T08:00:00+07:00',
        read: false,
      },
    ];

    const fetchMock = vi.fn((url, options = {}) => {
      const method = options.method || 'GET';
      if (url === '/api/me/notifications/unread-count' && method === 'GET') {
        return Promise.resolve(createJsonResponse({ count: 2 }));
      }
      if (url === '/api/me/notifications?page=0&size=10' && method === 'GET') {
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
      if (url === '/api/me/notifications/101/read' && method === 'POST') {
        return markReadDeferred.promise;
      }
      return Promise.reject(new Error(`Unexpected request: ${method} ${url}`));
    });
    globalThis.fetch = fetchMock;

    renderApp({ initialPath: '/tai-khoan?tab=thong-bao', permissions: ['LOAN_VIEW_OWN'] });

    const tabPanel = screen.getByRole('tabpanel');
    const dueSoonLink = await within(tabPanel).findByRole('link', { name: /Sách sắp đến hạn trả/ });
    await screen.findByRole('button', { name: 'Thông báo, 2 chưa đọc' });

    await user.click(dueSoonLink);

    await waitFor(() => {
      expect(screen.getByTestId('my-books-page')).toBeInTheDocument();
      expect(screen.getByTestId('location-probe')).toHaveTextContent('/sach-cua-toi');
      expect(screen.getByRole('button', { name: 'Thông báo, 1 chưa đọc' })).toBeInTheDocument();
    });

    // POST đã được gọi và hoàn tất sau khi NotificationsTab đã unmount.
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/me/notifications/101/read',
      expect.objectContaining({ method: 'POST' }),
    );
    markReadDeferred.resolve(createJsonResponse(undefined, 204));
    await act(async () => {
      await flushMicrotasks();
    });
    expect(screen.getByRole('button', { name: 'Thông báo, 1 chưa đọc' })).toBeInTheDocument();
  });

  // FR-41: bấm link thông báo trong khung chuông phải đóng khung, chuyển sang /sach-cua-toi, chỉ gọi POST khi thông báo chưa đọc.
  it('bấm link trong khung chuông đóng khung, đánh dấu đã đọc nếu chưa đọc và tới /sach-cua-toi', async () => {
    const user = userEvent.setup({ delay: null });
    const items = [
      {
        id: 201,
        type: 'OVERDUE',
        title: 'Sách quá hạn cần trả',
        content: 'Sách đã quá hạn 1 ngày.',
        createdAt: '2027-01-15T07:00:00+07:00',
        read: false,
      },
      {
        id: 202,
        type: 'RESERVATION_READY',
        title: 'Sách đặt trước đã sẵn sàng nhận',
        content: 'Mời đến quầy nhận sách.',
        createdAt: '2027-01-15T08:00:00+07:00',
        read: true,
      },
    ];

    let unreadCount = 1;
    const fetchMock = vi.fn((url, options = {}) => {
      const method = options.method || 'GET';
      if (url === '/api/me/notifications/unread-count' && method === 'GET') {
        return Promise.resolve(createJsonResponse({ count: unreadCount }));
      }
      if (url === '/api/me/notifications?page=0&size=10' && method === 'GET') {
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
      if (url === '/api/me/notifications/201/read' && method === 'POST') {
        unreadCount = 0;
        items[0] = { ...items[0], read: true };
        return Promise.resolve(createJsonResponse(undefined, 204));
      }
      return Promise.reject(new Error(`Unexpected request: ${method} ${url}`));
    });
    globalThis.fetch = fetchMock;

    renderApp({ initialPath: '/', permissions: ['LOAN_VIEW_OWN'] });

    const bellButton = await screen.findByRole('button', { name: 'Thông báo, 1 chưa đọc' });
    await user.click(bellButton);

    const dialog = await screen.findByRole('dialog', { name: 'Khung thông báo' });
    const overdueLink = await within(dialog).findByRole('link', { name: /Sách quá hạn cần trả/ });
    await user.click(overdueLink);

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Khung thông báo' })).not.toBeInTheDocument();
      expect(screen.getByTestId('location-probe')).toHaveTextContent('/sach-cua-toi');
      expect(screen.getByRole('button', { name: 'Thông báo' })).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/me/notifications/201/read',
      expect.objectContaining({ method: 'POST' }),
    );

    // Mở lại chuông và bấm thông báo đã đọc -> đóng khung nhưng không gọi POST đọc lại.
    await user.click(screen.getByRole('button', { name: 'Thông báo' }));
    const reopenedDialog = await screen.findByRole('dialog', { name: 'Khung thông báo' });
    const readReadyLink = await within(reopenedDialog).findByRole('link', {
      name: /Sách đặt trước đã sẵn sàng nhận/,
    });
    await user.click(readReadyLink);

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Khung thông báo' })).not.toBeInTheDocument();
    });
    const post202Calls = fetchMock.mock.calls.filter(
      ([url, opts]) => url === '/api/me/notifications/202/read' && opts?.method === 'POST',
    );
    expect(post202Calls).toHaveLength(0);
  });

  // FR-41: người không có quyền LOAN_VIEW_OWN không thấy link tới /sach-cua-toi nhưng vẫn bấm hoặc dùng bàn phím để đánh dấu đã đọc được.
  it('không hiện link khi thiếu LOAN_VIEW_OWN nhưng vẫn đánh dấu đã đọc bằng chuột và bàn phím', async () => {
    const user = userEvent.setup({ delay: null });
    const items = [
      {
        id: 301,
        type: 'RESERVATION_READY',
        title: 'Đặt trước đã sẵn sàng',
        content: 'Sách đang được giữ cho bạn.',
        createdAt: '2027-01-15T07:00:00+07:00',
        read: false,
      },
      {
        id: 302,
        type: 'DUE_SOON',
        title: 'Sách sắp đến hạn',
        content: 'Còn 2 ngày đến hạn.',
        createdAt: '2027-01-15T08:00:00+07:00',
        read: false,
      },
    ];

    const fetchMock = vi.fn((url, options = {}) => {
      const method = options.method || 'GET';
      if (url === '/api/me/notifications/unread-count' && method === 'GET') {
        return Promise.resolve(createJsonResponse({ count: 2 }));
      }
      if (url === '/api/me/notifications?page=0&size=10' && method === 'GET') {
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
      if (
        (url === '/api/me/notifications/301/read' || url === '/api/me/notifications/302/read') &&
        method === 'POST'
      ) {
        return Promise.resolve(createJsonResponse(undefined, 204));
      }
      return Promise.reject(new Error(`Unexpected request: ${method} ${url}`));
    });
    globalThis.fetch = fetchMock;

    renderApp({ initialPath: '/tai-khoan?tab=thong-bao', permissions: ['BOOK_VIEW'] });

    const tabPanel = screen.getByRole('tabpanel');
    await within(tabPanel).findByText('Đặt trước đã sẵn sàng');
    await screen.findByRole('button', { name: 'Thông báo, 2 chưa đọc' });

    // Không có quyền LOAN_VIEW_OWN -> không sinh link nào tới /sach-cua-toi.
    expect(within(tabPanel).queryAllByRole('link')).toHaveLength(0);
    expect(tabPanel.querySelectorAll('a button, button button, button a')).toHaveLength(0);

    // Bấm chuột vào nội dung thông báo -> gọi POST đánh dấu đã đọc, ở lại trang hiện tại.
    await user.click(within(tabPanel).getByRole('button', { name: /^Đặt trước đã sẵn sàng/ }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Thông báo, 1 chưa đọc' })).toBeInTheDocument();
      expect(within(tabPanel).getAllByText('Đã đọc')).toHaveLength(1);
    });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/me/notifications/301/read',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/tai-khoan?tab=thong-bao');

    // Kích hoạt bằng bàn phím (Enter) trên thông báo thứ hai -> gọi POST đánh dấu đã đọc.
    const secondTrigger = within(tabPanel).getByRole('button', { name: /^Sách sắp đến hạn/ });
    secondTrigger.focus();
    await user.keyboard('{Enter}');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Thông báo' })).toBeInTheDocument();
      expect(within(tabPanel).getAllByText('Đã đọc')).toHaveLength(2);
    });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/me/notifications/302/read',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/tai-khoan?tab=thong-bao');
  });
});
