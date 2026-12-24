import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createBook,
  deleteBook,
  fetchBook,
  fetchBooks,
  updateBook,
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
});
