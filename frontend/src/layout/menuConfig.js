export const MENU_VISIBILITY = {
  PUBLIC: 'public',
  AUTHENTICATED: 'authenticated',
};

export const MENU_ITEMS = [
  {
    key: 'home',
    label: 'Trang chủ',
    path: '/',
    iconKey: 'home',
    visibility: MENU_VISIBILITY.PUBLIC,
    isImplemented: true,
  },
  {
    key: 'catalog',
    label: 'Tra cứu sách',
    path: '/tra-cuu',
    iconKey: 'search',
    visibility: MENU_VISIBILITY.PUBLIC,
    isImplemented: true,
  },
  {
    key: 'account',
    label: 'Tài khoản và thông báo',
    path: '/tai-khoan',
    iconKey: 'user',
    visibility: MENU_VISIBILITY.AUTHENTICATED,
    isImplemented: true,
  },
  {
    key: 'my-books',
    label: 'Sách của tôi',
    path: '/sach-cua-toi',
    iconKey: 'read',
    permission: 'LOAN_VIEW_OWN',
    isImplemented: false,
  },
  {
    key: 'books',
    label: 'Quản lý sách',
    path: '/quan-ly/sach',
    iconKey: 'book',
    permission: 'BOOK_VIEW',
    isImplemented: false,
  },
  {
    key: 'categories',
    label: 'Danh mục',
    path: '/quan-ly/danh-muc',
    iconKey: 'catalog',
    permission: 'BOOK_MANAGE',
    isImplemented: false,
  },
  {
    key: 'readers',
    label: 'Độc giả',
    path: '/quan-ly/doc-gia',
    iconKey: 'team',
    permission: 'READER_VIEW',
    isImplemented: false,
  },
  {
    key: 'circulation',
    label: 'Mượn trả',
    iconKey: 'circulation',
    children: [
      {
        key: 'loan-create',
        label: 'Lập phiếu mượn',
        path: '/muon-tra/muon',
        permission: 'LOAN_CREATE',
        isImplemented: false,
      },
      {
        key: 'loan-return',
        label: 'Trả sách',
        path: '/muon-tra/tra',
        permission: 'LOAN_RETURN',
        isImplemented: false,
      },
      {
        key: 'loans-reservations',
        label: 'Phiếu mượn và đặt trước',
        path: '/muon-tra/phieu',
        permission: 'LOAN_CREATE',
        isImplemented: false,
      },
      {
        key: 'fines',
        label: 'Thu tiền phạt',
        path: '/muon-tra/phat',
        permission: 'FINE_MANAGE',
        isImplemented: false,
      },
    ],
  },
  {
    key: 'reports',
    label: 'Dashboard và báo cáo',
    path: '/bao-cao',
    iconKey: 'report',
    permission: 'REPORT_VIEW',
    isImplemented: false,
  },
  {
    key: 'admin',
    label: 'Quản trị',
    iconKey: 'admin',
    children: [
      {
        key: 'users',
        label: 'Người dùng',
        path: '/quan-tri/nguoi-dung',
        permission: 'USER_MANAGE',
        isImplemented: false,
      },
      {
        key: 'roles',
        label: 'Vai trò và quyền',
        path: '/quan-tri/vai-tro',
        permission: 'ROLE_MANAGE',
        isImplemented: false,
      },
      {
        key: 'loan-rules',
        label: 'Quy định mượn',
        path: '/quan-tri/quy-dinh-muon',
        permission: 'ROLE_MANAGE',
        isImplemented: false,
      },
      {
        key: 'audit-logs',
        label: 'Nhật ký',
        path: '/quan-tri/nhat-ky',
        permission: 'AUDIT_VIEW',
        isImplemented: false,
      },
    ],
  },
];

function isLeafItemVisible(item, isAuthenticated, permissionSet, includeUnimplemented) {
  if (!includeUnimplemented && !item.isImplemented) {
    return false;
  }
  if (item.visibility === MENU_VISIBILITY.PUBLIC) {
    return true;
  }
  if (!isAuthenticated) {
    return false;
  }
  if (item.visibility === MENU_VISIBILITY.AUTHENTICATED) {
    return true;
  }
  if (item.permission) {
    return permissionSet.has(item.permission);
  }
  return false;
}

export function filterMenuItems(
  items,
  { isAuthenticated = false, permissions = [], includeUnimplemented = false } = {},
) {
  const permissionSet = new Set(permissions);

  return items.reduce((visibleItems, item) => {
    if (Array.isArray(item.children)) {
      const visibleChildren = filterMenuItems(item.children, {
        isAuthenticated,
        permissions,
        includeUnimplemented,
      });
      if (visibleChildren.length > 0) {
        visibleItems.push({ ...item, children: visibleChildren });
      }
      return visibleItems;
    }

    if (isLeafItemVisible(item, isAuthenticated, permissionSet, includeUnimplemented)) {
      visibleItems.push(item);
    }
    return visibleItems;
  }, []);
}

export function getOpenGroupKeys(items, pathname) {
  for (const item of items) {
    if (Array.isArray(item.children)) {
      const hasMatchingChild = item.children.some(
        (child) => child.path === pathname || getOpenGroupKeys([child], pathname).length > 0,
      );
      if (hasMatchingChild) {
        return [item.key];
      }
    }
  }
  return [];
}
