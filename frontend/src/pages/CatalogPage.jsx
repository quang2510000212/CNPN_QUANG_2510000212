import { Typography } from 'antd';
import { EmptyState } from '../components/EmptyState';

export function CatalogPage() {
  return (
    <section aria-labelledby="catalog-page-title">
      <Typography.Title level={2} id="catalog-page-title">
        Tra cứu sách
      </Typography.Title>
      <EmptyState description="Chức năng tìm kiếm và tra cứu sách sẽ được bổ sung ở bước tiếp theo." />
    </section>
  );
}
