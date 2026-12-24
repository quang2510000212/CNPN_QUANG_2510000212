import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createBook,
  createBookCopy,
  deleteBook,
  deleteBookCopy,
  downloadBooksImportTemplate,
  exportBooks,
  fetchBook,
  fetchBookCopies,
  fetchBooks,
  importBooks,
  updateBook,
  updateBookCopy,
  uploadBookCover,
} from './booksApi';

describe('booksApi (FR-12, FR-13)', () => {
  afterEach(() => vi.unstubAllGlobals());

  // FR-12, Hợp đồng API mục 4: tải danh sách và chi tiết đầu sách gọi đúng đường dẫn và tham số lọc.
  it('gọi đúng GET danh sách và chi tiết sách', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ items: [], totalItems: 0 })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 7, title: 'Số đỏ' })));
    vi.stubGlobal('fetch', fetchMock);

    await fetchBooks({ q: 'số đỏ', categoryId: 2, available: true, page: 0, size: 20 });
    await fetchBook(7);

    expect(fetchMock.mock.calls[0][0]).toBe(
      '/api/books?q=s%E1%BB%91+%C4%91%E1%BB%8F&categoryId=2&available=true&page=0&size=20',
    );
    expect(fetchMock.mock.calls[1][0]).toBe('/api/books/7');
  });

  // FR-12, Hợp đồng API mục 4: POST, PUT, DELETE sách gửi đúng phương thức và đầy đủ trường kể cả mô tả null.
  it('gọi đúng POST, PUT, DELETE cho đầu sách', async () => {
    const payload = {
      isbn: '9786040000011',
      title: 'Dế Mèn phiêu lưu ký',
      authorIds: [1, 2],
      categoryId: 3,
      publisherId: 4,
      publishYear: 2022,
      description: null,
      price: 55000,
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 12, ...payload }), { status: 201 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 12, ...payload }), { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    await createBook(payload);
    await updateBook(12, payload);
    await deleteBook(12);

    expect(fetchMock.mock.calls[0][0]).toBe('/api/books');
    expect(fetchMock.mock.calls[0][1].method).toBe('POST');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual(payload);

    expect(fetchMock.mock.calls[1][0]).toBe('/api/books/12');
    expect(fetchMock.mock.calls[1][1].method).toBe('PUT');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual(payload);

    expect(fetchMock.mock.calls[2][0]).toBe('/api/books/12');
    expect(fetchMock.mock.calls[2][1].method).toBe('DELETE');
  });

  // FR-13, Hợp đồng API mục 4: tải ảnh bìa gửi PUT multipart/form-data với trường file.
  it('tải ảnh bìa gửi PUT FormData kèm trường file', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    const file = new File(['abc'], 'cover.png', { type: 'image/png' });
    await uploadBookCover(12, file);

    expect(fetchMock.mock.calls[0][0]).toBe('/api/books/12/cover');
    expect(fetchMock.mock.calls[0][1].method).toBe('PUT');
    const body = fetchMock.mock.calls[0][1].body;
    expect(body).toBeInstanceOf(FormData);
    expect(body.get('file')).toBe(file);
  });

  // FR-14, Hợp đồng API mục 4: gọi đúng GET/POST /api/books/{id}/copies và PUT/DELETE /api/copies/{id}.
  it('gọi đúng GET, POST, PUT, DELETE cho bản sao sách', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([])))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 3,
            barcode: 'BC001',
            shelfLocation: 'Kệ A1',
            status: 'AVAILABLE',
          }),
          { status: 201 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ id: 3, barcode: 'BC001', shelfLocation: null, status: 'RESERVED' }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    await fetchBookCopies(12);
    await createBookCopy(12, { barcode: 'BC001', shelfLocation: 'Kệ A1' });
    await updateBookCopy(3, { shelfLocation: null, status: 'AVAILABLE' });
    await deleteBookCopy(3);

    expect(fetchMock.mock.calls[0][0]).toBe('/api/books/12/copies');

    expect(fetchMock.mock.calls[1][0]).toBe('/api/books/12/copies');
    expect(fetchMock.mock.calls[1][1].method).toBe('POST');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
      barcode: 'BC001',
      shelfLocation: 'Kệ A1',
    });

    expect(fetchMock.mock.calls[2][0]).toBe('/api/copies/3');
    expect(fetchMock.mock.calls[2][1].method).toBe('PUT');
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({
      shelfLocation: null,
      status: 'AVAILABLE',
    });

    expect(fetchMock.mock.calls[3][0]).toBe('/api/copies/3');
    expect(fetchMock.mock.calls[3][1].method).toBe('DELETE');
  });

  // FR-18, FR-19, Hợp đồng API mục 4: xuất Excel giữ bộ lọc bỏ phân trang, tải file mẫu và import gửi FormData đúng trường.
  it('gọi đúng export theo bộ lọc không phân trang, tải file mẫu và POST import', async () => {
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn().mockReturnValue('blob:file');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(new Blob(['xlsx']), {
          status: 200,
          headers: { 'content-disposition': 'attachment; filename="books.xlsx"' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(new Blob(['tpl']), {
          status: 200,
          headers: { 'content-disposition': 'attachment; filename="template.xlsx"' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ importedRows: 2, skippedRows: 0, errors: [] }), {
          status: 200,
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    try {
      await exportBooks({ q: 'số đỏ', categoryId: 1, availableOnly: true, page: 2, size: 20 });
      await downloadBooksImportTemplate();
      const file = new File(['xlsx'], 'books.xlsx', {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      await importBooks(file, { skipInvalidRows: true });

      expect(fetchMock.mock.calls[0][0]).toBe(
        '/api/books/export?q=s%E1%BB%91+%C4%91%E1%BB%8F&categoryId=1&available=true',
      );
      expect(fetchMock.mock.calls[1][0]).toBe('/api/books/import-template');
      expect(fetchMock.mock.calls[2][0]).toBe('/api/books/import');
      expect(fetchMock.mock.calls[2][1].method).toBe('POST');
      const body = fetchMock.mock.calls[2][1].body;
      expect(body).toBeInstanceOf(FormData);
      expect(body.get('file')).toBe(file);
      expect(body.get('skipInvalidRows')).toBe('true');
    } finally {
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
      vi.restoreAllMocks();
    }
  });
});
