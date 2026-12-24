import { Alert, Button } from 'antd';

export function CatalogOptionsErrorAlert({ categoryOptions, authorOptions, publisherOptions }) {
  const failedEntries = [
    { label: 'thể loại', state: categoryOptions },
    { label: 'tác giả', state: authorOptions },
    { label: 'nhà xuất bản', state: publisherOptions },
  ].filter((entry) => Boolean(entry.state?.error));

  if (failedEntries.length === 0) {
    return null;
  }

  const failedLabels = failedEntries.map((entry) => entry.label).join(', ');
  const firstErrorMessage = failedEntries[0].state.error?.message;
  const description =
    firstErrorMessage || 'Đã xảy ra lỗi khi tải danh sách danh mục. Vui lòng thử lại.';

  function handleRetry() {
    for (const entry of failedEntries) {
      entry.state.reload?.();
    }
  }

  return (
    <Alert
      type="error"
      showIcon
      message={`Không thể tải danh mục (${failedLabels})`}
      description={description}
      action={
        <Button size="small" onClick={handleRetry}>
          Thử lại
        </Button>
      }
    />
  );
}
