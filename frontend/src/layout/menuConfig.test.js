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
  // FR-05, 04-thiet-ke-ui mục 3 & 5: cấu hình menu phải giữ đủ 16 mục điều hướng theo đặc tả ở một nơi duy nhất.
  it('khai báo đủ 16 mục menu lá theo đặc tả màn hình', () => {
    expect(countLeafItems(MENU_ITEMS)).toBe(16);
  });

  // FR-05, FR-06: mặc định chỉ hiển thị các màn hình đã triển khai (Trang chủ, Tra cứu sách, Tài khoản và thông báo, và Vai trò và quyền khi có ROLE_MANAGE).
  it('mặc định chỉ hiển thị các mục đã triển khai theo quyền của khách, người dùng thường và người có ROLE_MANAGE', () => {
    const guestItems = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: false,
      permissions: ['BOOK_VIEW', 'ROLE_MANAGE'],
    });
    expect(guestItems.map((item) => ({ label: item.label, path: item.path }))).toEqual([
      { label: 'Trang chủ', path: '/' },
      { label: 'Tra cứu sách', path: '/tra-cuu' },
    ]);

    const readerItems = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['BOOK_VIEW', 'LOAN_CREATE'],
    });
    expect(readerItems.map((item) => ({ label: item.label, path: item.path }))).toEqual([
      { label: 'Trang chủ', path: '/' },
      { label: 'Tra cứu sách', path: '/tra-cuu' },
      { label: 'Tài khoản và thông báo', path: '/tai-khoan' },
      { label: 'Quản lý sách', path: '/quan-ly/sach' },
      { label: 'Mượn trả', path: undefined },
    ]);
    const circulationGroup = readerItems.find((item) => item.key === 'circulation');
    const circulationItems = circulationGroup.children.map((child) => ({
      label: child.label,
      path: child.path,
    }));
    expect(circulationItems).toEqual([
      { label: 'Lập phiếu mượn', path: '/muon-tra/muon' },
      { label: 'Phiếu mượn và đặt trước', path: '/muon-tra/phieu' },
    ]);

    const adminItems = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['BOOK_VIEW', 'ROLE_MANAGE', 'USER_MANAGE'],
    });
    expect(adminItems.map((item) => item.key)).toEqual([
      'home',
      'catalog',
      'account',
      'books',
      'admin',
    ]);
    const adminGroup = adminItems.find((item) => item.key === 'admin');
    expect(adminGroup.children.map((child) => ({ label: child.label, path: child.path }))).toEqual([
      { label: 'Người dùng', path: '/quan-tri/nguoi-dung' },
      { label: 'Vai trò và quyền', path: '/quan-tri/vai-tro' },
      { label: 'Quy định mượn', path: '/quan-tri/quy-dinh-muon' },
    ]);
  });

  // FR-05, FR-11, FR-12, SCR-07, SCR-08: mục Quản lý sách (BOOK_VIEW) và Danh mục (BOOK_MANAGE) đã triển khai và ẩn khi thiếu quyền hoặc chưa đăng nhập.
  it('hiển thị mục Danh mục khi có BOOK_MANAGE, Quản lý sách khi có BOOK_VIEW và ẩn khi chưa đăng nhập', () => {
    const librarianItems = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['BOOK_MANAGE'],
    });
    expect(librarianItems.map((item) => ({ label: item.label, path: item.path }))).toEqual([
      { label: 'Trang chủ', path: '/' },
      { label: 'Tra cứu sách', path: '/tra-cuu' },
      { label: 'Tài khoản và thông báo', path: '/tai-khoan' },
      { label: 'Danh mục', path: '/quan-ly/danh-muc' },
    ]);

    const guestWithPermissions = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: false,
      permissions: ['BOOK_VIEW', 'BOOK_MANAGE'],
    });
    expect(guestWithPermissions.map((item) => item.key)).not.toContain('books');
    expect(guestWithPermissions.map((item) => item.key)).not.toContain('categories');
  });

  // FR-05: lọc đúng mục và mục con theo mã quyền (không phụ thuộc tên vai trò) khi các mục đã sẵn sàng.
  it('lọc đúng các mục và mục con theo tập quyền của người dùng', () => {
    const visibleItems = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['BOOK_VIEW', 'LOAN_CREATE', 'FINE_MANAGE'],
      includeUnimplemented: true,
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
      includeUnimplemented: true,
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

  // FR-05, FR-20, TC-20-01: mục Độc giả đã triển khai chỉ hiện cho người đã đăng nhập có quyền READER_VIEW.
  it('hiển thị mục Độc giả theo quyền READER_VIEW ở cấu hình mặc định (TC-20-01)', () => {
    const withReaderView = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['READER_VIEW'],
    });
    expect(withReaderView.map((item) => item.path)).toContain('/quan-ly/doc-gia');

    const withoutReaderView = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['BOOK_VIEW'],
    });
    expect(withoutReaderView.map((item) => item.path)).not.toContain('/quan-ly/doc-gia');
  });

  // FR-05, FR-08, TC-08-01: mục Người dùng trong nhóm Quản trị chỉ hiện cho người có quyền USER_MANAGE.
  it('hiển thị mục Người dùng theo quyền USER_MANAGE ở cấu hình mặc định (TC-08-01)', () => {
    const withUserManage = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['USER_MANAGE'],
    });
    const adminGroup = withUserManage.find((item) => item.key === 'admin');
    expect(adminGroup.children.map((child) => child.path)).toEqual(['/quan-tri/nguoi-dung']);

    const withoutUserManage = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['ROLE_MANAGE'],
    });
    const roleOnlyGroup = withoutUserManage.find((item) => item.key === 'admin');
    expect(roleOnlyGroup.children.map((child) => child.path)).toEqual([
      '/quan-tri/vai-tro',
      '/quan-tri/quy-dinh-muon',
    ]);
  });

  // FR-05, FR-10, TC-10-01: mục Nhật ký trong nhóm Quản trị chỉ hiện cho người có quyền AUDIT_VIEW.
  it('hiển thị mục Nhật ký theo quyền AUDIT_VIEW ở cấu hình mặc định (TC-10-01)', () => {
    const withAuditView = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['AUDIT_VIEW'],
    });
    const adminGroup = withAuditView.find((item) => item.key === 'admin');
    expect(adminGroup.children.map((child) => child.path)).toEqual(['/quan-tri/nhat-ky']);

    const withoutAuditView = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['USER_MANAGE'],
    });
    const userOnlyGroup = withoutAuditView.find((item) => item.key === 'admin');
    expect(userOnlyGroup.children.map((child) => child.path)).toEqual(['/quan-tri/nguoi-dung']);
  });

  // FR-05, FR-32, SCR-06: mục Sách của tôi đã triển khai chỉ hiện cho người đã đăng nhập có quyền LOAN_VIEW_OWN.
  it('hiển thị mục Sách của tôi theo quyền LOAN_VIEW_OWN ở cấu hình mặc định', () => {
    const withLoanViewOwn = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['LOAN_VIEW_OWN'],
    });
    expect(withLoanViewOwn.map((item) => item.path)).toContain('/sach-cua-toi');

    const withoutLoanViewOwn = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['BOOK_VIEW'],
    });
    expect(withoutLoanViewOwn.map((item) => item.path)).not.toContain('/sach-cua-toi');

    const guestWithLoanViewOwn = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: false,
      permissions: ['LOAN_VIEW_OWN'],
    });
    expect(guestWithLoanViewOwn.map((item) => item.path)).not.toContain('/sach-cua-toi');
  });

  // FR-05, FR-28, SCR-11: mục Trả sách trong nhóm Mượn trả chỉ hiện cho người có quyền LOAN_RETURN.
  it('hiển thị mục Trả sách theo quyền LOAN_RETURN ở cấu hình mặc định (FR-28)', () => {
    const withLoanReturn = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['LOAN_RETURN'],
    });
    const circulationGroup = withLoanReturn.find((item) => item.key === 'circulation');
    expect(circulationGroup.children.map((child) => child.path)).toContain('/muon-tra/tra');

    const withoutLoanReturn = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['BOOK_VIEW'],
    });
    expect(withoutLoanReturn.find((item) => item.key === 'circulation')).toBeUndefined();
  });

  // FR-05, FR-27: mục Phiếu mượn và đặt trước trong nhóm Mượn trả chỉ hiện cho người có quyền LOAN_CREATE.
  it('hiển thị mục Phiếu mượn và đặt trước theo quyền LOAN_CREATE ở cấu hình mặc định', () => {
    const withLoanCreate = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['LOAN_CREATE'],
    });
    const circulationGroup = withLoanCreate.find((item) => item.key === 'circulation');
    expect(circulationGroup.children.map((child) => child.path)).toContain('/muon-tra/phieu');

    const withoutLoanCreate = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['BOOK_VIEW'],
    });
    expect(withoutLoanCreate.map((item) => item.key)).not.toContain('circulation');
  });

  // FR-05, FR-34, SCR-13: mục Thu tiền phạt trong nhóm Mượn trả chỉ hiện cho người đã đăng nhập có quyền FINE_MANAGE.
  it('hiển thị mục Thu tiền phạt theo quyền FINE_MANAGE ở cấu hình mặc định (FR-34)', () => {
    const withFineManage = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['FINE_MANAGE'],
    });
    const circulationGroup = withFineManage.find((item) => item.key === 'circulation');
    expect(circulationGroup.children.map((child) => child.path)).toContain('/muon-tra/phat');

    const withoutFineManage = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['BOOK_VIEW'],
    });
    expect(withoutFineManage.find((item) => item.key === 'circulation')).toBeUndefined();

    const guestWithFineManage = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: false,
      permissions: ['FINE_MANAGE'],
    });
    expect(guestWithFineManage.find((item) => item.key === 'circulation')).toBeUndefined();
  });

  // FR-05, FR-24, SCR-17: mục Quy định mượn trong nhóm Quản trị chỉ hiện cho người đã đăng nhập có quyền ROLE_MANAGE.
  it('hiển thị mục Quy định mượn theo quyền ROLE_MANAGE ở cấu hình mặc định (FR-24)', () => {
    const withRoleManage = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['ROLE_MANAGE'],
    });
    const adminGroup = withRoleManage.find((item) => item.key === 'admin');
    expect(adminGroup.children.map((child) => child.path)).toContain('/quan-tri/quy-dinh-muon');

    const withoutRoleManage = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['USER_MANAGE'],
    });
    const userOnlyGroup = withoutRoleManage.find((item) => item.key === 'admin');
    expect(userOnlyGroup.children.map((child) => child.path)).not.toContain(
      '/quan-tri/quy-dinh-muon',
    );

    const guestWithRoleManage = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: false,
      permissions: ['ROLE_MANAGE'],
    });
    expect(guestWithRoleManage.find((item) => item.key === 'admin')).toBeUndefined();
  });

  // FR-05, FR-25, SCR-10: mục Lập phiếu mượn trong nhóm Mượn trả chỉ hiện cho người đã đăng nhập có quyền LOAN_CREATE.
  it('hiển thị mục Lập phiếu mượn theo quyền LOAN_CREATE ở cấu hình mặc định', () => {
    const withLoanCreate = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['LOAN_CREATE'],
    });
    const circulationGroup = withLoanCreate.find((item) => item.key === 'circulation');
    expect(circulationGroup.children.map((child) => child.path)).toContain('/muon-tra/muon');

    const withoutLoanCreate = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['BOOK_VIEW'],
    });
    expect(withoutLoanCreate.map((item) => item.key)).not.toContain('circulation');
  });

  // FR-05, FR-37, SCR-14: mục Dashboard và báo cáo đã triển khai chỉ hiện cho người đã đăng nhập có quyền REPORT_VIEW.
  it('hiển thị mục Dashboard và báo cáo theo quyền REPORT_VIEW ở cấu hình mặc định (FR-37)', () => {
    const withReportView = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['REPORT_VIEW'],
    });
    expect(withReportView.map((item) => item.path)).toContain('/bao-cao');

    const withoutReportView = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: true,
      permissions: ['BOOK_VIEW'],
    });
    expect(withoutReportView.map((item) => item.path)).not.toContain('/bao-cao');

    const guestWithReportView = filterMenuItems(MENU_ITEMS, {
      isAuthenticated: false,
      permissions: ['REPORT_VIEW'],
    });
    expect(guestWithReportView.map((item) => item.path)).not.toContain('/bao-cao');
  });
});
