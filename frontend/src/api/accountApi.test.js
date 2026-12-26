import { afterEach, describe, expect, it, vi } from 'vitest';
import { updateMyProfile } from './accountApi';

function createJsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => JSON.stringify(data),
  };
}

describe('accountApi.updateMyProfile (FR-23)', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  // FR-23, hợp đồng API mục 2: PUT /api/me/profile chỉ gửi đúng fullName và phone đã cắt khoảng trắng, không gửi kèm trường chỉ đọc.
  it('gửi PUT /api/me/profile chỉ với fullName và phone đã cắt khoảng trắng', async () => {
    const updatedReader = {
      id: 12,
      cardNumber: 'DG000012',
      fullName: 'Nguyễn Bình',
      email: 'docgia01@example.com',
      phone: '0901234567',
      type: 'STUDENT',
      cardExpiryDate: '2027-12-23',
      status: 'ACTIVE',
    };
    const fetchMock = vi.fn().mockResolvedValue(createJsonResponse(updatedReader));
    globalThis.fetch = fetchMock;

    const result = await updateMyProfile({
      fullName: '  Nguyễn Bình  ',
      phone: '  0901234567  ',
      type: 'LECTURER',
      status: 'LOCKED',
      cardExpiryDate: '2099-01-01',
      email: 'khac@example.com',
    });

    expect(result).toEqual(updatedReader);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/me/profile');
    expect(init.method).toBe('PUT');
    const parsedBody = JSON.parse(init.body);
    expect(Object.keys(parsedBody).sort()).toEqual(['fullName', 'phone']);
    expect(parsedBody).toEqual({
      fullName: 'Nguyễn Bình',
      phone: '0901234567',
    });
  });

  // FR-23, hợp đồng API mục 1 & 2: số điện thoại không bắt buộc, khi rỗng hoặc toàn khoảng trắng phải gửi null.
  it('gửi phone là null khi rỗng, chỉ chứa khoảng trắng hoặc không truyền', async () => {
    const fetchMock = vi.fn().mockResolvedValue(createJsonResponse({ id: 12, phone: null }));
    globalThis.fetch = fetchMock;

    await updateMyProfile({ fullName: 'Nguyễn An', phone: '' });
    await updateMyProfile({ fullName: 'Nguyễn An', phone: '   ' });
    await updateMyProfile({ fullName: 'Nguyễn An', phone: null });
    await updateMyProfile({ fullName: 'Nguyễn An' });

    expect(fetchMock).toHaveBeenCalledTimes(4);
    for (const [, init] of fetchMock.mock.calls) {
      expect(JSON.parse(init.body)).toEqual({
        fullName: 'Nguyễn An',
        phone: null,
      });
    }
  });
});
