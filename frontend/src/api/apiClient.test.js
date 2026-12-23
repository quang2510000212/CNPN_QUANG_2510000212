import { describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  createApiClient,
  NETWORK_ERROR_MESSAGE,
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
});
