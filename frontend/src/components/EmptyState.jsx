import { Empty } from 'antd';

export function EmptyState({ description = 'Không có dữ liệu.', children = null }) {
  return <Empty description={description}>{children}</Empty>;
}
