import { describe, expect, it } from 'vitest';
import { filterMenuItems, getOpenGroupKeys, MENU_ITEMS } from './menuConfig';

function countLeafItems(items) {
  return items.reduce((count, item) => {
    if (Array.isArray(item.children)) {
      return count + countLeafItems(item.children);
    }
    return count + 1;
  }, 0);
}

describe('menuConfig và filterMenuItems', () => {
  // FR-05, 04-thiet-ke-ui mục 3 & 5: cấu hình menu phải khai báo đủ 16 mục điều hướng theo đặc tả.
  it('khai báo đủ 16 mục menu lá theo đặc tả màn hình', () => {
    expect(countLeafItems(MENU_ITEMS)).toBe(16);
  });

  // FR-05: khách chưa đăng nhập chỉ thấy Trang chủ và Tra cứu sách, không lộ mục cần quyền.
  it('chỉ hiện Trang chủ và Tra cứu sách cho khách chưa đăng nhập', () => {
    const visibleItems = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: false,
      permissions: ['BOOK_VIEW', 'ROLE_MANAGE'],
    });

    expect(visibleItems.map((item) => ({ label: item.label, path: item.path }))).toEqual([
      { label: 'Trang chủ', path: '/' },
      { label: 'Tra cứu sách', path: '/tra-cuu' },
    ]);
  });

  // FR-05: người đã đăng nhập chỉ thấy mục công khai, mục đăng nhập và đúng các mục có mã quyền.
  it('lọc đúng các mục và mục con theo tập quyền của người dùng', () => {
    const visibleItems = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['BOOK_VIEW', 'LOAN_CREATE', 'FINE_MANAGE'],
    });

    expect(visibleItems.map((item) => item.key)).toEqual([
      'home',
      'catalog',
      'account',
      'books',
      'circulation',
    ]);

    const circulationGroup = visibleItems.find((item) => item.key === 'circulation');
    expect(circulationGroup.children.map((child) => child.path)).toEqual([
      '/muon-tra/muon',
      '/muon-tra/phieu',
      '/muon-tra/phat',
    ]);
  });

  // FR-05, 04-thiet-ke-ui mục 3: nhóm không còn mục con nào sau khi lọc phải bị ẩn hoàn toàn.
  it('ẩn nhóm menu khi người dùng không có quyền với bất kỳ mục con nào trong nhóm', () => {
    const visibleItems = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['LOAN_VIEW_OWN'],
    });

    const topLevelKeys = visibleItems.map((item) => item.key);
    expect(topLevelKeys).toEqual(['home', 'catalog', 'account', 'my-books']);
    expect(topLevelKeys).not.toContain('circulation');
    expect(topLevelKeys).not.toContain('admin');
  });

  // FR-05, 04-thiet-ke-ui mục 3: khi mở thẳng route con, nhóm menu cha phải được xác định để mở sẵn.
  it('xác định đúng nhóm cha cần mở sẵn khi mở thẳng route con', () => {
    expect(getOpenGroupKeys(MENU_ITEMS, '/quan-tri/vai-tro')).toEqual(['admin']);
    expect(getOpenGroupKeys(MENU_ITEMS, '/muon-tra/muon')).toEqual(['circulation']);
    expect(getOpenGroupKeys(MENU_ITEMS, '/')).toEqual([]);
  });
});
