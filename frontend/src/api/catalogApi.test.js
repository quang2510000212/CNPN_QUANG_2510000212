import { afterEach, expect, it, vi } from 'vitest';
import { CATALOG_KINDS, fetchAllCatalogItems } from './catalogApi';
import { buildQueryString } from './queryString';

afterEach(() => vi.unstubAllGlobals());

// Hợp đồng API mục 1: mỗi trang tối đa 100 mục, ô chọn không được thiếu mục từ thứ 101.
it('ghép đủ mọi trang danh mục cho ô chọn', async () => {
  const fetchMock = vi.fn(async (url) => {
    const page = Number(new URL(url, 'http://localhost').searchParams.get('page'));
    return new Response(JSON.stringify({ items: [{ id: page, name: `M${page}` }], totalPages: 2 }));
  });
  vi.stubGlobal('fetch', fetchMock);

  const items = await fetchAllCatalogItems(CATALOG_KINDS.AUTHORS);

  expect(items.map((item) => item.id)).toEqual([0, 1]);
  expect(fetchMock.mock.calls[0][0]).toBe('/api/authors?page=0&size=100');
});

it('bỏ tham số trống nhưng giữ 0 và false', () => {
  expect(buildQueryString({ q: '', role: null, page: 0, enabled: false })).toBe(
    '?page=0&enabled=false',
  );
});
