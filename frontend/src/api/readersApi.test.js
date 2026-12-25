import { afterEach, describe, expect, it, vi } from 'vitest';
import { exportReaders } from './readersApi';

describe('readersApi (FR-22)', () => {
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  afterEach(() => {
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  // FR-22, Hợp đồng API mục 5: xuất Excel độc giả gọi GET /api/readers/export chỉ kèm q, type, status, bỏ page/size/sort và truyền signal.
  it('gọi GET /api/readers/export với q, type, status và bỏ page/size/sort', async () => {
    URL.createObjectURL = vi.fn().mockReturnValue('blob:readers-export');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response('xlsx', {
          status: 200,
          headers: { 'content-disposition': 'attachment; filename="readers.xlsx"' },
        }),
      )
      .mockResolvedValueOnce(new Response('xlsx', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const controller = new AbortController();
    const firstResult = await exportReaders(
      {
        q: '  Nguyễn An  ',
        type: 'STUDENT',
        status: 'ACTIVE',
        page: 2,
        size: 50,
        sort: 'fullName,asc',
      },
      { signal: controller.signal },
    );

    const firstUrl = new URL(fetchMock.mock.calls[0][0], 'http://localhost');
    expect(firstUrl.pathname).toBe('/api/readers/export');
    expect(Array.from(firstUrl.searchParams.keys())).toEqual(['q', 'type', 'status']);
    expect(firstUrl.searchParams.get('q')).toBe('Nguyễn An');
    expect(firstUrl.searchParams.get('type')).toBe('STUDENT');
    expect(firstUrl.searchParams.get('status')).toBe('ACTIVE');
    expect(fetchMock.mock.calls[0][1].method).toBe('GET');
    expect(fetchMock.mock.calls[0][1].signal).toBe(controller.signal);
    expect(firstResult.filename).toBe('readers.xlsx');

    // Khi bộ lọc trống hoặc chỉ có khoảng trắng thì không gửi tham số lọc hay phân trang.
    await exportReaders({
      q: '   ',
      type: null,
      status: '',
      page: 1,
      size: 20,
      sort: 'cardNumber,desc',
    });
    expect(fetchMock.mock.calls[1][0]).toBe('/api/readers/export');
  });

  // FR-22, Hợp đồng API mục 1: khi máy chủ không trả Content-Disposition thì lưu file với tên dự phòng danh-sach-doc-gia.xlsx.
  it('dùng tên file dự phòng danh-sach-doc-gia.xlsx khi thiếu header', async () => {
    URL.createObjectURL = vi.fn().mockReturnValue('blob:readers-fallback');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const fetchMock = vi.fn().mockResolvedValueOnce(new Response('xlsx', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await exportReaders();

    expect(fetchMock.mock.calls[0][0]).toBe('/api/readers/export');
    expect(result.filename).toBe('danh-sach-doc-gia.xlsx');
  });
});
