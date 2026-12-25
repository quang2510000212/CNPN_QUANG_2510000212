import { Col, Row, Typography } from 'antd';
import { useAuth } from '../auth/authContext';
import { DEFAULT_RECOMMENDATIONS_LIMIT, useRecommendations } from '../hooks/useRecommendations';
import { BookCard } from './BookCard';

/** Khối "Gợi ý cho bạn" trên Trang chủ (FR-17, SCR-02); ẩn khi tải, lỗi hoặc rỗng. */
export function RecommendedBooksSection() {
  const { isAuthenticated, isLoadingAccount, user, account } = useAuth();
  const userKey = user?.id ?? user?.username ?? account?.id ?? account?.username ?? null;
  const { items, isLoading, error } = useRecommendations({
    enabled: Boolean(isAuthenticated) && !isLoadingAccount,
    userKey,
    limit: DEFAULT_RECOMMENDATIONS_LIMIT,
  });

  if (isLoading || error || items.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="home-recommendations-title">
      <div className="home-section-header">
        <Typography.Title level={3} id="home-recommendations-title">
          Gợi ý cho bạn
        </Typography.Title>
      </div>
      <Row gutter={[16, 16]}>
        {items.map((book) => (
          <Col key={book.id} xs={12} sm={12} md={8} lg={6}>
            <BookCard book={book} linkState={{ from: '/' }} />
          </Col>
        ))}
      </Row>
    </section>
  );
}
