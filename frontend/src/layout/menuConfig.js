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
  },
  {
    key: 'catalog',
    label: 'Tra cứu sách',
    path: '/tra-cuu',
    iconKey: 'search',
    visibility: MENU_VISIBILITY.PUBLIC,
  },
  {
    key: 'account',
    label: 'Tài khoản và thông báo',
    path: '/tai-khoan',
    iconKey: 'user',
    visibility: MENU_VISIBILITY.AUTHENTICATED,
  },
  {
    key: 'my-books',
    label: 'Sách của tôi',
    path: '/sach-cua-toi',
    iconKey: 'read',
    permission: 'LOAN_VIEW_OWN',
  },
  {
    key: 'books',
    label: 'Quản lý sách',
    path: '/quan-ly/sach',
    iconKey: 'book',
    permission: 'BOOK_VIEW',
  },
  {
    key: 'categories',
    label: 'Danh mục',
    path: '/quan-ly/danh-muc',
    iconKey: 'catalog',
    permission: 'BOOK_MANAGE',
  },
  {
    key: 'readers',
    label: 'Độc giả',
    path: '/quan-ly/doc-gia',
    iconKey: 'team',
    permission: 'READER_VIEW',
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
      },
      {
        key: 'loan-return',
        label: 'Trả sách',
        path: '/muon-tra/tra',
        permission: 'LOAN_RETURN',
      },
      {
        key: 'loans-reservations',
        label: 'Phiếu mượn và đặt trước',
        path: '/muon-tra/phieu',
        permission: 'LOAN_CREATE',
      },
      {
        key: 'fines',
        label: 'Thu tiền phạt',
        path: '/muon-tra/phat',
        permission: 'FINE_MANAGE',
      },
    ],
  },
  {
    key: 'reports',
    label: 'Dashboard và báo cáo',
    path: '/bao-cao',
    iconKey: 'report',
    permission: 'REPORT_VIEW',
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
      },
      {
        key: 'roles',
        label: 'Vai trò và quyền',
        path: '/quan-tri/vai-tro',
        permission: 'ROLE_MANAGE',
      },
      {
        key: 'loan-rules',
        label: 'Quy định mượn',
        path: '/quan-tri/quy-dinh-muon',
        permission: 'ROLE_MANAGE',
      },
      {
        key: 'audit-logs',
        label: 'Nhật ký',
        path: '/quan-tri/nhat-ky',
        permission: 'AUDIT_VIEW',
      },
    ],
  },
];

function isLeafItemVisible(item, isAuthenticated, permissionSet) {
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

export function filterMenuItems(items, { isAuthenticated = false, permissions = [] } = {}) {
  const permissionSet = new Set(permissions);

  return items.reduce((visibleItems, item) => {
    if (Array.isArray(item.children)) {
      const visibleChildren = filterMenuItems(item.children, { isAuthenticated, permissions });
      if (visibleChildren.length > 0) {
        visibleItems.push({ ...item, children: visibleChildren });
      }
      return visibleItems;
    }

    if (isLeafItemVisible(item, isAuthenticated, permissionSet)) {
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
