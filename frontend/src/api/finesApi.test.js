import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, resetApiAuth, setAccessTokenProvider } from './apiClient';
import { downloadFineReceipt } from './finesApi';

describe('finesApi.downloadFineReceipt (FR-36)', () => {
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  afterEach(() => {
    resetApiAuth();
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  // FR-36, FR-04, Hợp đồng API mục 8: tải biên nhận gửi Authorization Bearer tới /api/fines/{id}/receipt, lưu PDF và thu hồi object URL.
  it('FR-36: gửi Authorization Bearer tới /api/fines/{id}/receipt, lưu PDF và thu hồi object URL sau khi tải', async () => {
    const createObjectUrlMock = vi.fn().mockReturnValue('blob:fine-receipt-102');
    const revokeObjectUrlMock = vi.fn();
    URL.createObjectURL = createObjectUrlMock;
    URL.revokeObjectURL = revokeObjectUrlMock;
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    setAccessTokenProvider(() => 'fine-receipt-token');
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response('%PDF-1.4', {
        status: 200,
        headers: {
          'content-type': 'application/pdf',
          'content-disposition': 'attachment; filename="bien-nhan-102.pdf"',
        },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const controller = new AbortController();
    const result = await downloadFineReceipt(102, { signal: controller.signal });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/fines/102/receipt');
    expect(init.method).toBe('GET');
    expect(init.headers.get('Authorization')).toBe('Bearer fine-receipt-token');
    expect(init.signal).toBe(controller.signal);

    expect(result.filename).toBe('bien-nhan-102.pdf');
    // Không so lớp Blob: Response của Node và jsdom có thể dùng hai lớp Blob khác nhau.
    expect(result.blob.type).toBe('application/pdf');
    expect(result.blob.size).toBe('%PDF-1.4'.length);
    expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlMock).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlMock).toHaveBeenCalledWith('blob:fine-receipt-102');
  });

  // FR-36, Hợp đồng API mục 8: khoản phạt chưa thu trả 400 FINE_NOT_PAID phải ném ApiError chứa nguyên văn message server và không tạo object URL.
  it('FR-36: trả ApiError kèm nguyên văn message server khi gặp lỗi 400 FINE_NOT_PAID', async () => {
    const createObjectUrlMock = vi.fn();
    const revokeObjectUrlMock = vi.fn();
    URL.createObjectURL = createObjectUrlMock;
    URL.revokeObjectURL = revokeObjectUrlMock;

    setAccessTokenProvider(() => 'fine-receipt-token');
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          status: 400,
          code: 'FINE_NOT_PAID',
          message: 'Khoản phạt chưa được thu, không thể xuất biên nhận',
          errors: [],
        }),
        {
          status: 400,
          headers: { 'content-type': 'application/json' },
        },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    let caughtError;
    try {
      await downloadFineReceipt(101);
    } catch (err) {
      caughtError = err;
    }

    expect(caughtError).toBeInstanceOf(ApiError);
    expect(caughtError).toMatchObject({
      status: 400,
      code: 'FINE_NOT_PAID',
      message: 'Khoản phạt chưa được thu, không thể xuất biên nhận',
      errors: [],
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/fines/101/receipt');
    expect(fetchMock.mock.calls[0][1].headers.get('Authorization')).toBe(
      'Bearer fine-receipt-token',
    );
    expect(createObjectUrlMock).not.toHaveBeenCalled();
    expect(revokeObjectUrlMock).not.toHaveBeenCalled();
  });
});
