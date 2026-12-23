import { Skeleton } from 'antd';

export function LoadingState({ rows = 4, label = 'Đang tải dữ liệu' }) {
  return (
    <div role="status" aria-busy="true" aria-label={label}>
      <Skeleton active paragraph={{ rows }} />
    </div>
  );
}
