import { Typography } from 'antd';
import { EmptyState } from '../components/EmptyState';

export function HomePage() {
  return (
    <section aria-labelledby="home-page-title">
      <Typography.Title level={2} id="home-page-title">
        Trang chủ
      </Typography.Title>
      <EmptyState description="Nội dung trang chủ và danh sách sách mới sẽ được bổ sung ở bước tiếp theo." />
    </section>
  );
}
