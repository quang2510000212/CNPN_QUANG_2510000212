import { useEffect, useRef } from 'react';
import { Button, Space } from 'antd';
import { useAuth } from '../auth/authContext';
import { ForbiddenPage } from '../pages/ForbiddenPage';
import { ApiErrorState } from './ApiErrorState';
import { ErrorState } from './ErrorState';
import { LoadingState } from './LoadingState';

export function ProtectedRoute({ permission = null, children }) {
  const {
    isInitializing,
    isAuthenticated,
    isAuthUnavailable,
    authError,
    authLoopError,
    isLoadingAccount,
    account,
    accountError,
    permissions,
    login,
    retryAuth,
    reloadAccount,
    retryAfterAuthLoop,
  } = useAuth();
  const hasTriggeredLoginRef = useRef(false);

  const shouldRedirectToLogin =
    !isInitializing && !isAuthenticated && !isAuthUnavailable && !authLoopError && Boolean(login);

  useEffect(() => {
    if (shouldRedirectToLogin && !hasTriggeredLoginRef.current) {
      hasTriggeredLoginRef.current = true;
      login();
    }
  }, [shouldRedirectToLogin, login]);

  if (isInitializing) {
    return <LoadingState label="Đang kiểm tra phiên đăng nhập" />;
  }

  if (authLoopError) {
    return (
      <ErrorState
        title="Không thể xác thực phiên đăng nhập"
        description={authLoopError}
        onRetry={retryAfterAuthLoop}
      />
    );
  }

  if (!isAuthenticated) {
    if (isAuthUnavailable) {
      return (
        <ErrorState
          title="Không thể kết nối đến máy chủ xác thực"
          description={authError || 'Máy chủ đăng nhập tạm thời không phản hồi. Vui lòng thử lại.'}
          onRetry={retryAuth}
        />
      );
    }
    return (
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <LoadingState label="Đang chuyển sang trang đăng nhập" />
        <div>
          <Button type="primary" onClick={login || undefined} disabled={!login}>
            Đăng nhập
          </Button>
        </div>
      </Space>
    );
  }

  if (isLoadingAccount) {
    return <LoadingState label="Đang tải thông tin quyền truy cập" />;
  }

  if (permission) {
    if (accountError && !account) {
      return (
        <ApiErrorState
          error={accountError}
          title="Không thể tải thông tin phân quyền"
          onRetry={reloadAccount}
        />
      );
    }

    const requiredCodes = Array.isArray(permission) ? permission : [permission];
    const isAllowed = requiredCodes.some((code) => permissions.includes(code));
    if (!isAllowed) {
      return <ForbiddenPage />;
    }
  }

  return children;
}
