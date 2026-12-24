export const CATALOG_PAGE_SIZE = 12;
export const DEFAULT_CATALOG_SORT = 'createdAt,desc';

export const CATALOG_SORT_OPTIONS = [
  { value: 'createdAt,desc', label: 'Mới thêm' },
  { value: 'title,asc', label: 'Tên sách (A–Z)' },
  { value: 'title,desc', label: 'Tên sách (Z–A)' },
  { value: 'publishYear,desc', label: 'Năm xuất bản (mới nhất)' },
  { value: 'publishYear,asc', label: 'Năm xuất bản (cũ nhất)' },
];

const VALID_SORT_VALUES = new Set(CATALOG_SORT_OPTIONS.map((option) => option.value));
const MAX_YEAR = 9999;

export const DEFAULT_CATALOG_FILTERS = Object.freeze({
  q: '',
  categoryId: null,
  authorId: null,
  publisherId: null,
  yearFrom: null,
  yearTo: null,
  available: false,
  sort: DEFAULT_CATALOG_SORT,
  page: 1,
});

function parsePositiveInt(rawValue, maxValue = Number.MAX_SAFE_INTEGER) {
  if (rawValue === null || rawValue === undefined) {
    return null;
  }
  const trimmed = String(rawValue).trim();
  if (!/^[1-9]\d*$/.test(trimmed)) {
    return null;
  }
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maxValue) {
    return null;
  }
  return parsed;
}

/** Đọc bộ lọc, sắp xếp và số trang (từ 1) từ URL; bỏ qua tham số sai định dạng (FR-15). */
export function parseCatalogSearchParams(searchParams) {
  const params =
    searchParams instanceof URLSearchParams ? searchParams : new URLSearchParams(searchParams);
  const rawSort = (params.get('sort') || '').trim();

  return {
    q: (params.get('q') || '').trim(),
    categoryId: parsePositiveInt(params.get('categoryId')),
    authorId: parsePositiveInt(params.get('authorId')),
    publisherId: parsePositiveInt(params.get('publisherId')),
    yearFrom: parsePositiveInt(params.get('yearFrom'), MAX_YEAR),
    yearTo: parsePositiveInt(params.get('yearTo'), MAX_YEAR),
    available: params.get('available') === 'true',
    sort: VALID_SORT_VALUES.has(rawSort) ? rawSort : DEFAULT_CATALOG_SORT,
    page: parsePositiveInt(params.get('page')) ?? 1,
  };
}

export function isInvalidYearRange(yearFrom, yearTo) {
  return yearFrom !== null && yearTo !== null && yearFrom > yearTo;
}

/** Ghi bộ lọc và trang (từ 1) ra URLSearchParams; bỏ giá trị mặc định để URL gọn. */
export function buildCatalogSearchParams(filters = DEFAULT_CATALOG_FILTERS) {
  const params = new URLSearchParams();
  const trimmedKeyword = typeof filters.q === 'string' ? filters.q.trim() : '';

  if (trimmedKeyword) {
    params.set('q', trimmedKeyword);
  }
  const categoryId = parsePositiveInt(filters.categoryId);
  if (categoryId !== null) {
    params.set('categoryId', String(categoryId));
  }
  const authorId = parsePositiveInt(filters.authorId);
  if (authorId !== null) {
    params.set('authorId', String(authorId));
  }
  const publisherId = parsePositiveInt(filters.publisherId);
  if (publisherId !== null) {
    params.set('publisherId', String(publisherId));
  }
  const yearFrom = parsePositiveInt(filters.yearFrom, MAX_YEAR);
  if (yearFrom !== null) {
    params.set('yearFrom', String(yearFrom));
  }
  const yearTo = parsePositiveInt(filters.yearTo, MAX_YEAR);
  if (yearTo !== null) {
    params.set('yearTo', String(yearTo));
  }
  if (filters.available) {
    params.set('available', 'true');
  }
  if (VALID_SORT_VALUES.has(filters.sort) && filters.sort !== DEFAULT_CATALOG_SORT) {
    params.set('sort', filters.sort);
  }
  const page = parsePositiveInt(filters.page) ?? 1;
  if (page > 1) {
    params.set('page', String(page));
  }

  return params;
}

/** Chuyển bộ lọc URL (trang từ 1) sang tham số GET /api/books (trang từ 0, 12 cuốn/trang). */
export function toCatalogApiParams(filters = DEFAULT_CATALOG_FILTERS) {
  return {
    q: filters.q || undefined,
    categoryId: filters.categoryId ?? undefined,
    authorId: filters.authorId ?? undefined,
    publisherId: filters.publisherId ?? undefined,
    yearFrom: filters.yearFrom ?? undefined,
    yearTo: filters.yearTo ?? undefined,
    available: filters.available ? true : undefined,
    sort: VALID_SORT_VALUES.has(filters.sort) ? filters.sort : DEFAULT_CATALOG_SORT,
    page: Math.max(0, (filters.page || 1) - 1),
    size: CATALOG_PAGE_SIZE,
  };
}

export function countActiveCatalogFilters(filters = DEFAULT_CATALOG_FILTERS) {
  let count = 0;
  if (filters.categoryId !== null) {
    count += 1;
  }
  if (filters.authorId !== null) {
    count += 1;
  }
  if (filters.publisherId !== null) {
    count += 1;
  }
  if (filters.yearFrom !== null) {
    count += 1;
  }
  if (filters.yearTo !== null) {
    count += 1;
  }
  if (filters.available) {
    count += 1;
  }
  return count;
}

export function hasAnyCatalogFilter(filters = DEFAULT_CATALOG_FILTERS) {
  return (
    Boolean(filters.q) ||
    countActiveCatalogFilters(filters) > 0 ||
    filters.sort !== DEFAULT_CATALOG_SORT
  );
}
