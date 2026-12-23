import { Alert, Button } from 'antd';

export function ErrorState({
  title = 'Không thể tải dữ liệu',
  description = 'Đã xảy ra lỗi khi tải dữ liệu. Vui lòng thử lại.',
  onRetry = null,
  retryLabel = 'Thử lại',
}) {
  return (
    <Alert
      type="error"
      showIcon
      message={title}
      description={description}
      action={
        onRetry ? (
          <Button size="small" onClick={onRetry}>
            {retryLabel}
          </Button>
        ) : null
      }
    />
  );
}
