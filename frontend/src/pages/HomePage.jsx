import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Col, Input, Row, Space, Typography } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { buildQueryString } from '../api/queryString';
import { useAuth } from '../auth/authContext';
import { ApiErrorState } from '../components/ApiErrorState';
import { BookCard } from '../components/BookCard';
import { EmptyState } from '../components/EmptyState';
import { LoadingState } from '../components/LoadingState';
import { RecommendedBooksSection } from '../components/RecommendedBooksSection';
import { useBooks } from '../hooks/useBooks';
import { getDisplayName } from '../utils/displayName';
import './HomePage.css';

const NEW_BOOKS_PARAMS = Object.freeze({
  page: 0,
  size: 8,
  sort: 'createdAt,desc',
});

export function HomePage() {
  const [keyword, setKeyword] = useState('');
  const navigate = useNavigate();
  const { isAuthenticated, account, user } = useAuth();
  const { items, isLoading, error, reload } = useBooks(NEW_BOOKS_PARAMS);

  const displayName = getDisplayName({ account, user });
  const greeting =
    isAuthenticated && displayName ? `Xin chào, ${displayName}` : 'Chào mừng đến với Thư viện';

  function handleSearchSubmit(event) {
    event.preventDefault();
    const trimmed = keyword.trim();
    navigate(`/tra-cuu${buildQueryString({ q: trimmed })}`);
  }

  let newBooksContent;
  if (error) {
    newBooksContent = (
      <ApiErrorState error={error} title="Không tải được danh sách sách mới" onRetry={reload} />
    );
  } else if (isLoading) {
    newBooksContent = <LoadingState label="Đang tải danh sách sách mới" />;
  } else if (items.length === 0) {
    newBooksContent = <EmptyState description="Chưa có sách nào trong thư viện" />;
  } else {
    newBooksContent = (
      <Row gutter={[16, 16]}>
        {items.map((book) => (
          <Col key={book.id} xs={12} sm={12} md={8} lg={6}>
            <BookCard book={book} linkState={{ from: '/' }} />
          </Col>
        ))}
      </Row>
    );
  }

  return (
    <div className="home-page">
      <section className="home-hero" aria-labelledby="home-page-title">
        <Typography.Title level={2} id="home-page-title">
          {greeting}
        </Typography.Title>
        <Typography.Paragraph type="secondary" className="home-hero-subtitle">
          Tra cứu đầu sách theo tên sách, tác giả hoặc ISBN và xem nhanh tình trạng sẵn sàng.
        </Typography.Paragraph>
        <form className="home-search-form" role="search" onSubmit={handleSearchSubmit}>
          <Space.Compact style={{ width: '100%' }}>
            <Input
              size="large"
              allowClear
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="Tìm theo tên sách, tác giả hoặc ISBN..."
              aria-label="Tìm sách theo tên sách, tác giả hoặc ISBN"
            />
            <Button type="primary" size="large" htmlType="submit" icon={<SearchOutlined />}>
              Tìm sách
            </Button>
          </Space.Compact>
        </form>
      </section>

      <RecommendedBooksSection />

      <section aria-labelledby="home-new-books-title">
        <div className="home-section-header">
          <Typography.Title level={3} id="home-new-books-title">
            Sách mới
          </Typography.Title>
        </div>
        {newBooksContent}
      </section>
    </div>
  );
}
