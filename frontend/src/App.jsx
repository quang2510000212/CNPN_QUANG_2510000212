import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { AuthProvider } from './auth/AuthProvider';
import { ApiFeedbackBridge } from './components/ApiFeedbackBridge';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AppLayout } from './layout/AppLayout';
import { AccountPage } from './pages/AccountPage';
import { BooksManagementPage } from './pages/BooksManagementPage';
import { CatalogManagementPage } from './pages/CatalogManagementPage';
import { CatalogPage } from './pages/CatalogPage';
import { ForbiddenPage } from './pages/ForbiddenPage';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RolesPermissionsPage } from './pages/RolesPermissionsPage';
import { appTheme } from './theme/themeConfig';

export function AppRoutes() {
  return (
    <AppLayout>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/tra-cuu" element={<CatalogPage />} />
        <Route
          path="/tai-khoan"
          element={
            <ProtectedRoute>
              <AccountPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly/sach"
          element={
            <ProtectedRoute permission="BOOK_VIEW">
              <BooksManagementPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly/danh-muc"
          element={
            <ProtectedRoute permission="BOOK_MANAGE">
              <CatalogManagementPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-tri/vai-tro"
          element={
            <ProtectedRoute permission="ROLE_MANAGE">
              <RolesPermissionsPage />
            </ProtectedRoute>
          }
        />
        <Route path="/403" element={<ForbiddenPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AppLayout>
  );
}

export function App() {
  return (
    <ConfigProvider locale={viVN} theme={appTheme}>
      <AntdApp>
        <ApiFeedbackBridge />
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </AntdApp>
    </ConfigProvider>
  );
}
