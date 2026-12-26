import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { AuthProvider } from './auth/AuthProvider';
import { ApiFeedbackBridge } from './components/ApiFeedbackBridge';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AppLayout } from './layout/AppLayout';
import { AccountPage } from './pages/AccountPage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { BookDetailPage } from './pages/BookDetailPage';
import { BooksManagementPage } from './pages/BooksManagementPage';
import { CatalogManagementPage } from './pages/CatalogManagementPage';
import { CatalogPage } from './pages/CatalogPage';
import { FinesPage } from './pages/FinesPage';
import { ForbiddenPage } from './pages/ForbiddenPage';
import { HomePage } from './pages/HomePage';
import { LoanRulesPage } from './pages/LoanRulesPage';
import { LoanCreatePage } from './pages/LoanCreatePage';
import { MyBooksPage } from './pages/MyBooksPage';
import { LoansPage } from './pages/LoansPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ReadersPage } from './pages/ReadersPage';
import { ReportsPage } from './pages/ReportsPage';
import { ReturnBooksPage } from './pages/ReturnBooksPage';
import { RolesPermissionsPage } from './pages/RolesPermissionsPage';
import { UsersPage } from './pages/UsersPage';
import { appTheme } from './theme/themeConfig';

export function AppRoutes() {
  return (
    <AppLayout>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/tra-cuu" element={<CatalogPage />} />
        <Route path="/sach/:id" element={<BookDetailPage />} />
        <Route
          path="/tai-khoan"
          element={
            <ProtectedRoute>
              <AccountPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/sach-cua-toi"
          element={
            <ProtectedRoute permission="LOAN_VIEW_OWN">
              <MyBooksPage />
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
          path="/quan-ly/doc-gia"
          element={
            <ProtectedRoute permission="READER_VIEW">
              <ReadersPage />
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
          path="/muon-tra/muon"
          element={
            <ProtectedRoute permission="LOAN_CREATE">
              <LoanCreatePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/muon-tra/tra"
          element={
            <ProtectedRoute permission="LOAN_RETURN">
              <ReturnBooksPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/muon-tra/phieu"
          element={
            <ProtectedRoute permission="LOAN_CREATE">
              <LoansPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/muon-tra/phat"
          element={
            <ProtectedRoute permission="FINE_MANAGE">
              <FinesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/bao-cao"
          element={
            <ProtectedRoute permission="REPORT_VIEW">
              <ReportsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-tri/nguoi-dung"
          element={
            <ProtectedRoute permission="USER_MANAGE">
              <UsersPage />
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
        <Route
          path="/quan-tri/quy-dinh-muon"
          element={
            <ProtectedRoute permission="ROLE_MANAGE">
              <LoanRulesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-tri/nhat-ky"
          element={
            <ProtectedRoute permission="AUDIT_VIEW">
              <AuditLogsPage />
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
