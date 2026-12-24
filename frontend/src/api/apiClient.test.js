import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  createApiClient,
  NETWORK_ERROR_MESSAGE,
  parseContentDispositionFilename,
  SERVICE_UNAVAILABLE_MESSAGE,
} from './apiClient';

function createMockResponse({ status = 200, body = '', contentType = 'application/json' } = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(contentType ? { 'content-type': contentType } : {}),
    text: async () => body,
  };
}

describe('apiClient', () => {
  // Hợp đồng API mục 1, FR-26: lỗi backend phải ánh xạ đủ status, code, message, errors vào ApiError.
  it('ném ApiError đọc đúng dạng lỗi theo mục 1 hợp đồng API', async () => {
    const errorPayload = {
      status: 400,
      code: 'BORROW_NOT_ALLOWED',
      message: 'Độc giả không đủ điều kiện mượn',
      errors: [
        { field: null, code: 'CARD_EXPIRED', message: 'Thẻ đã hết hạn' },
        { field: null, code: 'UNPAID_FINE', message: 'Còn khoản phạt chưa đóng' },
      ],
    };
    const fetchImpl = vi.fn().mockResolvedValue(
      createMockResponse({
        status: 400,
        body: JSON.stringify(errorPayload),
      }),
    );
    const client = createApiClient({ fetchImpl });
    const requestPayload = { cardNumber: 'DG000012', barcodes: [] };

    await expect(client.post('/loans', requestPayload)).rejects.toBeInstanceOf(ApiError);
    await expect(client.post('/loans', requestPayload)).rejects.toMatchObject({
      name: 'ApiError',
      status: 400,
      code: 'BORROW_NOT_ALLOWED',
      message: 'Độc giả không đủ điều kiện mượn',
      errors: errorPayload.errors,
    });
  });

  // Hợp đồng API mục 1, NFR-08: phản hồi không phải JSON (như nginx 502 HTML) có thông báo tiếng Việt riêng.
  it('ném ApiError tiếng Việt khi nhận phản hồi không phải JSON (nginx 502)', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createMockResponse({
        status: 502,
        body: '<html><body><h1>502 Bad Gateway</h1></body></html>',
        contentType: 'text/html',
      }),
    );
    const client = createApiClient({ fetchImpl });

    await expect(client.get('/books')).rejects.toMatchObject({
      name: 'ApiError',
      status: 502,
      code: 'INVALID_RESPONSE',
      message: SERVICE_UNAVAILABLE_MESSAGE,
      errors: [],
    });
  });

  // NFR-08, NFR-09: lỗi mạng phải trả thông báo tiếng Việt để khối lỗi hiển thị rõ cho người dùng.
  it('ném ApiError với thông báo tiếng Việt khi không kết nối được máy chủ', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    const client = createApiClient({ fetchImpl });

    await expect(client.get('/books')).rejects.toMatchObject({
      name: 'ApiError',
      status: 0,
      code: 'NETWORK_ERROR',
      message: NETWORK_ERROR_MESSAGE,
      errors: [],
    });
  });

  // NFR-08, NFR-09: đứt mạng giữa chừng khi đọc thân phản hồi cũng phải ném ApiError NETWORK_ERROR.
  it('ném ApiError NETWORK_ERROR khi response.text() lỗi do đứt mạng giữa chừng', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      text: async () => {
        throw new TypeError('network stream interrupted');
      },
    });
    const client = createApiClient({ fetchImpl });

    await expect(client.get('/books')).rejects.toBeInstanceOf(ApiError);
    await expect(client.get('/books')).rejects.toMatchObject({
      name: 'ApiError',
      status: 0,
      code: 'NETWORK_ERROR',
      message: NETWORK_ERROR_MESSAGE,
      errors: [],
    });
  });

  // Hợp đồng API mục 1: thao tác trả mã 204 không có thân JSON phải trả về undefined.
  it('trả về undefined khi máy chủ phản hồi mã 204', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createMockResponse({
        status: 204,
        body: '',
        contentType: '',
      }),
    );
    const client = createApiClient({ fetchImpl });

    const result = await client.del('/books/1');

    expect(result).toBeUndefined();
  });

  // FR-04, NFR-02: khi có token truy cập, yêu cầu API phải gửi Authorization Bearer (API không giữ phiên).
  it('gắn header Authorization Bearer khi có hàm lấy token trả về token', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createMockResponse({
        status: 200,
        body: JSON.stringify({ username: 'docgia01' }),
      }),
    );
    const client = createApiClient({
      getAccessToken: () => 'sample-access-token',
      fetchImpl,
    });

    const data = await client.get('/me');

    expect(data).toEqual({ username: 'docgia01' });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('/api/me');
    expect(init.headers.get('Authorization')).toBe('Bearer sample-access-token');
  });

  // FR-04: khi không có token, không gắn header Authorization để tránh gửi giá trị không hợp lệ.
  it('không gắn header Authorization khi không có token', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createMockResponse({
        status: 200,
        body: JSON.stringify({ items: [] }),
      }),
    );
    const client = createApiClient({
      getAccessToken: () => null,
      fetchImpl,
    });

    await client.get('/books');

    const [, init] = fetchImpl.mock.calls[0];
    expect(init.headers.has('Authorization')).toBe(false);
  });

  // FR-04: khi API trả 401 với người đã đăng nhập, buộc làm mới token và gọi lại đúng một lần.
  it('buộc làm mới token và gọi lại đúng một lần khi gặp 401', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        createMockResponse({
          status: 401,
          body: JSON.stringify({ status: 401, code: 'UNAUTHENTICATED', message: 'Hết hạn' }),
        }),
      )
      .mockResolvedValueOnce(
        createMockResponse({
          status: 200,
          body: JSON.stringify({ username: 'docgia01' }),
        }),
      );
    const refreshAccessToken = vi.fn().mockResolvedValue('refreshed-token');
    const onUnauthorized = vi.fn();
    const onAuthorizedResponse = vi.fn();

    const client = createApiClient({
      getAccessToken: () => 'expired-token',
      refreshAccessToken,
      onUnauthorized,
      onAuthorizedResponse,
      fetchImpl,
    });

    const data = await client.get('/me');

    expect(data).toEqual({ username: 'docgia01' });
    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(refreshAccessToken).toHaveBeenCalledWith('expired-token');
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(fetchImpl.mock.calls[1][1].headers.get('Authorization')).toBe('Bearer refreshed-token');
    expect(onUnauthorized).not.toHaveBeenCalled();
    expect(onAuthorizedResponse).toHaveBeenCalledTimes(1);
  });

  // FR-04: sau khi buộc làm mới và gọi lại một lần mà vẫn 401 thì không lặp tiếp, báo onUnauthorized để chuyển đăng nhập.
  it('gọi onUnauthorized và không lặp thêm nếu lần gọi lại sau 401 vẫn trả 401', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createMockResponse({
        status: 401,
        body: JSON.stringify({ status: 401, code: 'UNAUTHENTICATED', message: 'Sai issuer' }),
      }),
    );
    const refreshAccessToken = vi.fn().mockResolvedValue('refreshed-token');
    const onUnauthorized = vi.fn();

    const client = createApiClient({
      getAccessToken: () => 'old-token',
      refreshAccessToken,
      onUnauthorized,
      fetchImpl,
    });

    await expect(client.get('/me')).rejects.toMatchObject({ status: 401, code: 'UNAUTHENTICATED' });
    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  // FR-04: khách (không có token) gọi API nhận 401 không được gọi làm mới hay chuyển sang đăng nhập.
  it('không làm mới token và không chuyển đăng nhập khi khách nhận 401', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createMockResponse({
        status: 401,
        body: JSON.stringify({ status: 401, code: 'UNAUTHENTICATED', message: 'Chưa đăng nhập' }),
      }),
    );
    const refreshAccessToken = vi.fn();
    const onUnauthorized = vi.fn();

    const client = createApiClient({
      getAccessToken: () => null,
      refreshAccessToken,
      onUnauthorized,
      fetchImpl,
    });

    await expect(client.get('/books')).rejects.toMatchObject({ status: 401 });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(refreshAccessToken).not.toHaveBeenCalled();
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  // FR-04: thao tác ghi (POST/PUT/DELETE) nhận 403 phải gọi hook thông báo lỗi 403 với message tiếng Việt từ server.
  it('gọi onForbiddenMutation với message server cho POST, PUT, DELETE trả 403', async () => {
    const forbiddenResponse = createMockResponse({
      status: 403,
      body: JSON.stringify({
        status: 403,
        code: 'FORBIDDEN',
        message: 'Bạn không có quyền quản lý vai trò.',
        errors: [],
      }),
    });
    const fetchImpl = vi.fn().mockResolvedValue(forbiddenResponse);
    const onForbiddenMutation = vi.fn();
    const client = createApiClient({ fetchImpl, onForbiddenMutation });

    await expect(client.post('/roles', { name: 'STAFF' })).rejects.toMatchObject({ status: 403 });
    await expect(client.put('/roles/STAFF', { description: 'Mô tả' })).rejects.toMatchObject({
      status: 403,
    });
    await expect(client.del('/roles/STAFF')).rejects.toMatchObject({ status: 403 });

    expect(onForbiddenMutation).toHaveBeenCalledTimes(3);
    expect(onForbiddenMutation).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 403,
        message: 'Bạn không có quyền quản lý vai trò.',
      }),
    );
  });

  // FR-04: yêu cầu GET trả 403 không gọi hook thông báo thao tác để trang tự hiển thị màn hình 403.
  it('không gọi onForbiddenMutation khi GET trả 403', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createMockResponse({
        status: 403,
        body: JSON.stringify({ status: 403, code: 'FORBIDDEN', message: 'Thiếu quyền xem' }),
      }),
    );
    const onForbiddenMutation = vi.fn();
    const client = createApiClient({ fetchImpl, onForbiddenMutation });

    await expect(client.get('/users')).rejects.toMatchObject({ status: 403 });
    expect(onForbiddenMutation).not.toHaveBeenCalled();
  });
});

describe('apiClient.download (FR-18, FR-19)', () => {
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  afterEach(() => {
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    vi.restoreAllMocks();
  });

  function createBlobResponse({ status = 200, content = 'excel-data', contentDisposition = '' }) {
    const headers = new Headers();
    if (contentDisposition) {
      headers.set('content-disposition', contentDisposition);
    }
    return {
      ok: status >= 200 && status < 300,
      status,
      headers,
      blob: async () => new Blob([content]),
      text: async () => content,
    };
  }

  // Hợp đồng API mục 1, FR-19: đọc đúng tên file từ Content-Disposition dạng filename*=UTF-8''... và filename="...".
  it('đọc đúng tên file từ Content-Disposition cả dạng filename* UTF-8 và filename thường', () => {
    expect(
      parseContentDispositionFilename(
        "attachment; filename=fallback.xlsx; filename*=UTF-8''danh-s%C3%A1ch-s%C3%A1ch.xlsx",
      ),
    ).toBe('danh-sách-sách.xlsx');
    expect(parseContentDispositionFilename('attachment; filename="mau-import-sach.xlsx"')).toBe(
      'mau-import-sach.xlsx',
    );
    expect(parseContentDispositionFilename('attachment')).toBeNull();
  });

  // Hợp đồng API mục 1, FR-19: tải file nhị phân dùng tên từ Content-Disposition hoặc tên dự phòng, lưu qua object URL và thu hồi ngay.
  it('tải file nhị phân, lưu bằng object URL rồi thu hồi và dùng tên dự phòng khi thiếu header', async () => {
    const createObjectUrlMock = vi.fn().mockReturnValue('blob:download-1');
    const revokeObjectUrlMock = vi.fn();
    URL.createObjectURL = createObjectUrlMock;
    URL.revokeObjectURL = revokeObjectUrlMock;
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        createBlobResponse({
          contentDisposition: "attachment; filename*=UTF-8''s%C3%A1ch-2026.xlsx",
        }),
      )
      .mockResolvedValueOnce(createBlobResponse({ contentDisposition: '' }));
    const client = createApiClient({ fetchImpl });

    const first = await client.download('/books/export', { fallbackFilename: 'du-phong.xlsx' });
    expect(first.filename).toBe('sách-2026.xlsx');
    expect(first.blob).toBeInstanceOf(Blob);
    expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlMock).toHaveBeenCalledWith('blob:download-1');
    expect(clickSpy).toHaveBeenCalledTimes(1);

    const second = await client.download('/books/export', { fallbackFilename: 'du-phong.xlsx' });
    expect(second.filename).toBe('du-phong.xlsx');
  });

  // Hợp đồng API mục 1, FR-19: khi API tải file trả lỗi JSON (như 403/400) phải đọc và ném ApiError có message tiếng Việt.
  it('đọc lỗi JSON thành ApiError khi yêu cầu tải file thất bại', async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(
      createMockResponse({
        status: 403,
        body: JSON.stringify({
          status: 403,
          code: 'FORBIDDEN',
          message: 'Bạn không có quyền xuất danh sách sách.',
          errors: [],
        }),
      }),
    );
    const client = createApiClient({ fetchImpl });

    await expect(
      client.download('/books/export', { fallbackFilename: 'sach.xlsx' }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 403,
      code: 'FORBIDDEN',
      message: 'Bạn không có quyền xuất danh sách sách.',
    });
  });

  // FR-04, FR-19: tải file gặp 401 phải dùng lại luồng làm mới token và thử lại đúng một lần.
  it('làm mới token và thử tải lại một lần khi gặp 401', async () => {
    URL.createObjectURL = vi.fn().mockReturnValue('blob:retry-ok');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        createMockResponse({
          status: 401,
          body: JSON.stringify({ status: 401, code: 'UNAUTHENTICATED', message: 'Hết hạn' }),
        }),
      )
      .mockResolvedValueOnce(
        createBlobResponse({ contentDisposition: 'attachment; filename="books.xlsx"' }),
      );
    const refreshAccessToken = vi.fn().mockResolvedValue('new-token');
    const onAuthorizedResponse = vi.fn();
    const client = createApiClient({
      getAccessToken: () => 'expired-token',
      refreshAccessToken,
      onAuthorizedResponse,
      fetchImpl,
    });

    const result = await client.download('/books/export', { fallbackFilename: 'sach.xlsx' });

    expect(result.filename).toBe('books.xlsx');
    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(refreshAccessToken).toHaveBeenCalledWith('expired-token');
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(fetchImpl.mock.calls[1][1].headers.get('Authorization')).toBe('Bearer new-token');
    expect(onAuthorizedResponse).toHaveBeenCalledTimes(1);
  });
});
