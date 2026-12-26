import { afterEach, expect, it, vi } from 'vitest';
import {
  CATALOG_KINDS,
  createCatalogItem,
  deleteCatalogItem,
  fetchAllCatalogItems,
  updateCatalogItem,
} from './catalogApi';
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

// FR-11, Hợp đồng API mục 4: thêm, sửa, xóa danh mục gọi đúng endpoint, phương thức và mã hóa id.
it('gọi đúng POST, PUT, DELETE cho các loại danh mục', async () => {
  const createdBody = JSON.stringify({ id: 10, name: 'Văn học', description: null });
  const updatedBody = JSON.stringify({ id: 10, name: 'Văn học VN', description: 'Mô tả' });
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(new Response(createdBody, { status: 201 }))
    .mockResolvedValueOnce(new Response(updatedBody, { status: 200 }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetchMock);

  await createCatalogItem(CATALOG_KINDS.CATEGORIES, { name: 'Văn học', description: null });
  await updateCatalogItem(CATALOG_KINDS.AUTHORS, 10, { name: 'Văn học VN', description: 'Mô tả' });
  await deleteCatalogItem(CATALOG_KINDS.PUBLISHERS, 10);

  expect(fetchMock.mock.calls[0][0]).toBe('/api/categories');
  expect(fetchMock.mock.calls[0][1].method).toBe('POST');
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
    name: 'Văn học',
    description: null,
  });

  expect(fetchMock.mock.calls[1][0]).toBe('/api/authors/10');
  expect(fetchMock.mock.calls[1][1].method).toBe('PUT');
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
    name: 'Văn học VN',
    description: 'Mô tả',
  });

  expect(fetchMock.mock.calls[2][0]).toBe('/api/publishers/10');
  expect(fetchMock.mock.calls[2][1].method).toBe('DELETE');
});

it('bỏ tham số trống nhưng giữ 0 và false', () => {
  expect(buildQueryString({ q: '', role: null, page: 0, enabled: false })).toBe(
    '?page=0&enabled=false',
  );
});
