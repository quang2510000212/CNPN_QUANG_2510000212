import { apiClient } from './apiClient';
import { buildQueryString } from './queryString';

export const CATALOG_KINDS = {
  CATEGORIES: 'categories',
  AUTHORS: 'authors',
  PUBLISHERS: 'publishers',
};

const MAX_PAGE_SIZE = 100;

export function fetchCatalogItems(kind, params, { signal } = {}) {
  return apiClient.get(`/${kind}${buildQueryString(params)}`, { signal });
}

export function createCatalogItem(kind, { name, description }) {
  return apiClient.post(`/${kind}`, { name, description });
}

export function updateCatalogItem(kind, id, { name, description }) {
  return apiClient.put(`/${kind}/${encodeURIComponent(id)}`, { name, description });
}

export function deleteCatalogItem(kind, id) {
  return apiClient.del(`/${kind}/${encodeURIComponent(id)}`);
}

/** Lấy hết danh mục cho ô chọn; API trả tối đa 100 mục mỗi trang. */
export async function fetchAllCatalogItems(kind, { signal } = {}) {
  const items = [];
  let page = 0;
  let totalPages = 1;
  while (page < totalPages) {
    const result = await fetchCatalogItems(kind, { page, size: MAX_PAGE_SIZE }, { signal });
    items.push(...result.items);
    totalPages = result.totalPages;
    page += 1;
  }
  return items;
}
