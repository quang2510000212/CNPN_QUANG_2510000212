import { ForbiddenPage } from '../pages/ForbiddenPage';
import { ErrorState } from './ErrorState';

export function ApiErrorState({
  error,
  title = 'Không thể tải dữ liệu',
  description = 'Đã xảy ra lỗi khi tải dữ liệu. Vui lòng thử lại.',
  onRetry = null,
  retryLabel = 'Thử lại',
}) {
  if (error?.status === 403) {
    return <ForbiddenPage />;
  }

  return (
    <ErrorState
      title={title}
      description={error?.message || description}
      onRetry={onRetry}
      retryLabel={retryLabel}
    />
  );
}
