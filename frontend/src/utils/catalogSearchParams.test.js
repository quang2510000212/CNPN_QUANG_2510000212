import { describe, expect, it } from 'vitest';
import {
  buildCatalogSearchParams,
  CATALOG_PAGE_SIZE,
  DEFAULT_CATALOG_SORT,
  isInvalidYearRange,
  parseCatalogSearchParams,
  toCatalogApiParams,
} from './catalogSearchParams';

describe('catalogSearchParams (FR-15)', () => {
  // FR-15: URL lưu bộ lọc, sắp xếp và trang bắt đầu từ 1; API nhận trang bắt đầu từ 0 và 12 cuốn mỗi trang.
  it('đọc đúng bộ lọc hợp lệ từ URL và đổi sang tham số API trang từ 0, cỡ trang 12', () => {
    const parsed = parseCatalogSearchParams(
      '?q=%20L%E1%BA%ADp%20tr%C3%ACnh%20&categoryId=3&authorId=7&publisherId=2&yearFrom=2020&yearTo=2025&available=true&sort=title,asc&page=2',
    );

    expect(parsed).toEqual({
      q: 'Lập trình',
      categoryId: 3,
      authorId: 7,
      publisherId: 2,
      yearFrom: 2020,
      yearTo: 2025,
      available: true,
      sort: 'title,asc',
      page: 2,
    });

    expect(toCatalogApiParams(parsed)).toEqual({
      q: 'Lập trình',
      categoryId: 3,
      authorId: 7,
      publisherId: 2,
      yearFrom: 2020,
      yearTo: 2025,
      available: true,
      sort: 'title,asc',
      page: 1,
      size: CATALOG_PAGE_SIZE,
    });
    expect(CATALOG_PAGE_SIZE).toBe(12);
  });

  // FR-15: tham số sai định dạng hoặc không hợp lệ trên URL phải bị bỏ qua an toàn, không làm vỡ trang hay gửi sort sai lên API.
  it('bỏ qua các tham số sai trên URL và dùng giá trị mặc định an toàn', () => {
    const parsed = parseCatalogSearchParams(
      '?categoryId=abc&authorId=-5&publisherId=0&yearFrom=10000&yearTo=nam&available=yes&sort=price,desc&page=0&unknown=1',
    );

    expect(parsed).toEqual({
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
  });

  // FR-15: từ năm lớn hơn đến năm là khoảng năm không hợp lệ để giao diện báo ngay và không gọi API.
  it('phát hiện đúng khoảng năm sai khi từ năm lớn hơn đến năm', () => {
    expect(isInvalidYearRange(2025, 2020)).toBe(true);
    expect(isInvalidYearRange(2020, 2020)).toBe(false);
    expect(isInvalidYearRange(2020, 2025)).toBe(false);
    expect(isInvalidYearRange(2025, null)).toBe(false);
    expect(isInvalidYearRange(null, 2020)).toBe(false);
  });

  // FR-15: ghi URL sạch, bỏ giá trị mặc định (trang 1, sắp xếp mặc định) để chia sẻ link gọn và đồng bộ Back.
  it('tạo chuỗi tham số URL gọn và giữ nguyên bộ lọc khác mặc định', () => {
    const defaultParams = buildCatalogSearchParams({
      q: '   ',
      categoryId: null,
      authorId: null,
      publisherId: null,
      yearFrom: null,
      yearTo: null,
      available: false,
      sort: DEFAULT_CATALOG_SORT,
      page: 1,
    });
    expect(defaultParams.toString()).toBe('');

    const filteredParams = buildCatalogSearchParams({
      q: 'Java',
      categoryId: 4,
      authorId: null,
      publisherId: 9,
      yearFrom: 2018,
      yearTo: 2024,
      available: true,
      sort: 'publishYear,desc',
      page: 3,
    });
    expect(filteredParams.toString()).toBe(
      'q=Java&categoryId=4&publisherId=9&yearFrom=2018&yearTo=2024&available=true&sort=publishYear%2Cdesc&page=3',
    );
  });
});
