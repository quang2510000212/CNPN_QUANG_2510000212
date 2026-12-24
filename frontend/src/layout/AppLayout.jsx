import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Alert, Button, Drawer, Grid, Layout, Menu, Typography } from 'antd';
import {
  AppstoreOutlined,
  BarChartOutlined,
  BellOutlined,
  BookOutlined,
  HomeOutlined,
  MenuFoldOutlined,
  MenuOutlined,
  MenuUnfoldOutlined,
  ReadOutlined,
  SearchOutlined,
  SettingOutlined,
  SwapOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useAuth } from '../auth/authContext';
import { DESIGN_TOKENS } from '../theme/themeConfig';
import { filterMenuItems, getOpenGroupKeys, MENU_ITEMS } from './menuConfig';
import './AppLayout.css';

const { Header, Sider, Content } = Layout;

const MENU_ICONS = {
  home: <HomeOutlined />,
  search: <SearchOutlined />,
  user: <UserOutlined />,
  read: <ReadOutlined />,
  book: <BookOutlined />,
  catalog: <AppstoreOutlined />,
  team: <TeamOutlined />,
  circulation: <SwapOutlined />,
  report: <BarChartOutlined />,
  admin: <SettingOutlined />,
};

function toAntMenuItems(items) {
  return items.map((item) => {
    const icon = item.iconKey ? MENU_ICONS[item.iconKey] : undefined;
    if (Array.isArray(item.children)) {
      return {
        key: item.key,
        icon,
        label: item.label,
        children: toAntMenuItems(item.children),
      };
    }
    return {
      key: item.path,
      icon,
      label: <Link to={item.path}>{item.label}</Link>,
    };
  });
}

function getSelectedMenuKeys(items, pathname) {
  for (const item of items) {
    if (Array.isArray(item.children)) {
      const childMatch = getSelectedMenuKeys(item.children, pathname);
      if (childMatch.length > 0) {
        return childMatch;
      }
    } else if (item.path === pathname) {
      return [item.path];
    }
  }
  return [];
}

export function AppLayout({ children }) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const screens = Grid.useBreakpoint();
  const {
    isAuthenticated,
    isAuthUnavailable,
    authError,
    authLoopError,
    account,
    user,
    permissions,
    login,
    register,
    logout,
    retryAuth,
    retryAfterAuthLoop,
  } = useAuth();
  const displayName =
    account?.reader?.fullName?.trim() ||
    user?.fullName?.trim() ||
    account?.fullName?.trim() ||
    user?.username ||
    account?.username;

  const hasBreakpointInfo = Object.keys(screens).length > 0;
  const isDesktop = hasBreakpointInfo ? Boolean(screens.lg) : true;

  const visibleMenuItems = filterMenuItems(MENU_ITEMS, { isAuthenticated, permissions });
  const antMenuItems = toAntMenuItems(visibleMenuItems);
  const selectedKeys = getSelectedMenuKeys(visibleMenuItems, location.pathname);
  const activeGroupKeys = getOpenGroupKeys(visibleMenuItems, location.pathname);
  const activeGroupSignature = `${location.pathname}|${activeGroupKeys.join(',')}`;

  const [openKeysState, setOpenKeysState] = useState(() => ({
    signature: activeGroupSignature,
    keys: activeGroupKeys,
  }));

  const openKeys =
    openKeysState.signature === activeGroupSignature
      ? openKeysState.keys
      : Array.from(new Set([...openKeysState.keys, ...activeGroupKeys]));

  const navigationMenu = (
    <Menu
      className="app-nav-menu"
      theme="dark"
      mode="inline"
      selectedKeys={selectedKeys}
      openKeys={isCollapsed && isDesktop ? undefined : openKeys}
      onOpenChange={(keys) => setOpenKeysState({ signature: activeGroupSignature, keys })}
      items={antMenuItems}
      onClick={() => {
        if (!isDesktop) {
          setIsDrawerOpen(false);
        }
      }}
    />
  );

  return (
    <>
      <a href="#main-content" className="skip-link">
        Bỏ qua tới nội dung
      </a>
      <Layout className="app-layout">
        {isDesktop ? (
          <Sider
            theme="dark"
            width={DESIGN_TOKENS.layout.siderWidth}
            collapsedWidth={DESIGN_TOKENS.layout.siderCollapsedWidth}
            collapsible
            collapsed={isCollapsed}
            trigger={null}
          >
            <div className="app-sider-brand">{isCollapsed ? 'TV' : 'Thư viện'}</div>
            {navigationMenu}
          </Sider>
        ) : (
          <Drawer
            placement="left"
            open={isDrawerOpen}
            onClose={() => setIsDrawerOpen(false)}
            width={DESIGN_TOKENS.layout.siderWidth}
            title="Menu điều hướng"
            styles={{
              header: { display: 'none' },
              body: { padding: 0, backgroundColor: DESIGN_TOKENS.colors.sider },
            }}
          >
            <div className="app-sider-brand">Thư viện</div>
            {navigationMenu}
          </Drawer>
        )}

        <Layout>
          <Header className="app-header">
            <div className="app-header-left">
              {isDesktop ? (
                <Button
                  type="text"
                  icon={isCollapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                  aria-label={isCollapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
                  onClick={() => setIsCollapsed((prev) => !prev)}
                />
              ) : (
                <Button
                  type="text"
                  icon={<MenuOutlined />}
                  aria-label="Mở menu điều hướng"
                  onClick={() => setIsDrawerOpen(true)}
                />
              )}
              <span className="app-brand-title">
                {isDesktop ? 'Hệ thống Quản lý Thư viện' : 'Thư viện'}
              </span>
            </div>

            <div className="app-header-actions">
              {isAuthenticated ? (
                <>
                  <Button
                    type="text"
                    icon={<BellOutlined />}
                    aria-label="Thông báo"
                    onClick={() => navigate('/tai-khoan')}
                  />
                  {isDesktop && displayName ? (
                    <Typography.Text>{displayName}</Typography.Text>
                  ) : null}
                  <Button onClick={logout || undefined} disabled={!logout}>
                    Đăng xuất
                  </Button>
                </>
              ) : (
                <>
                  <Button onClick={login || undefined} disabled={!login}>
                    Đăng nhập
                  </Button>
                  <Button type="primary" onClick={register || undefined} disabled={!register}>
                    Đăng ký
                  </Button>
                </>
              )}
            </div>
          </Header>

          {isAuthUnavailable ? (
            <Alert
              type="warning"
              showIcon
              banner
              message={
                authError ||
                'Không thể kết nối đến máy chủ xác thực. Bạn vẫn có thể sử dụng các chức năng công khai.'
              }
              action={
                retryAuth ? (
                  <Button size="small" onClick={retryAuth}>
                    Thử lại
                  </Button>
                ) : null
              }
            />
          ) : null}

          {authLoopError ? (
            <Alert
              type="error"
              showIcon
              banner
              message={authLoopError}
              action={
                retryAfterAuthLoop ? (
                  <Button size="small" onClick={retryAfterAuthLoop}>
                    Thử lại
                  </Button>
                ) : null
              }
            />
          ) : null}

          <Content id="main-content" tabIndex={-1} className="app-content">
            <div className="app-content-inner">{children}</div>
          </Content>
        </Layout>
      </Layout>
    </>
  );
}
