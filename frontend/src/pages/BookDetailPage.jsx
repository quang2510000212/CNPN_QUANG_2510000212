import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Button, Col, Descriptions, Row, Space, Tag, Typography } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { usePermission } from '../auth/authContext';
import { ApiErrorState } from '../components/ApiErrorState';
import { BookCard } from '../components/BookCard';
import { BookCover } from '../components/BookCover';
import { ReserveBookAction } from '../components/books/ReserveBookAction';
import { LoadingState } from '../components/LoadingState';
import { useBookDetail } from '../hooks/useBookDetail';
import { formatCurrencyVn } from '../utils/formatters';
import { NotFoundPage } from './NotFoundPage';
import './BookDetailPage.css';

const DESCRIPTIONS_COLUMN = { xs: 1, sm: 2 };

function resolveBackTarget(locationState) {
  const from = locationState?.from;
  if (typeof from === 'string' && from.startsWith('/') && !from.startsWith('//')) {
    return from;
  }
  return '/tra-cuu';
}

function formatAuthors(authors) {
  if (!Array.isArray(authors) || authors.length === 0) {
    return 'Chưa rõ tác giả';
  }
  const names = authors.map((author) => author?.name).filter(Boolean);
  return names.length > 0 ? names.join(', ') : 'Chưa rõ tác giả';
}

export function BookDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const backTarget = resolveBackTarget(location.state);
  const canReserveOwn = usePermission('RESERVATION_OWN');
  const { isIdValid, book, similarBooks, isLoading, error, reload, refreshBook } =
    useBookDetail(id);

  if (!isIdValid || error?.status === 404) {
    return <NotFoundPage />;
  }

  if (error?.status === 403) {
    return <ApiErrorState error={error} />;
  }

  const backButton = (
    <div>
      <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(backTarget)}>
        Quay lại
      </Button>
    </div>
  );

  if (error) {
    return (
      <div className="book-detail-page">
        {backButton}
        <ApiErrorState error={error} title="Không tải được thông tin sách" onRetry={reload} />
      </div>
    );
  }

  if (isLoading || !book) {
    return (
      <div className="book-detail-page">
        {backButton}
        <LoadingState label="Đang tải thông tin sách" />
      </div>
    );
  }

  const availableCopies = typeof book.availableCopies === 'number' ? book.availableCopies : 0;
  const totalCopies = typeof book.totalCopies === 'number' ? book.totalCopies : 0;
  const isAvailable = availableCopies > 0;
  const descriptionText =
    typeof book.description === 'string' && book.description.trim()
      ? book.description.trim()
      : 'Chưa có mô tả cho cuốn sách này.';

  const detailItems = [
    {
      key: 'authors',
      label: 'Tác giả',
      children: formatAuthors(book.authors),
    },
    {
      key: 'category',
      label: 'Thể loại',
      children: book.category?.name || '—',
    },
    {
      key: 'publisher',
      label: 'Nhà xuất bản',
      children: book.publisher?.name || '—',
    },
    {
      key: 'publishYear',
      label: 'Năm xuất bản',
      children: book.publishYear ?? '—',
    },
    {
      key: 'isbn',
      label: 'ISBN',
      children: book.isbn || '—',
    },
    {
      key: 'price',
      label: 'Giá sách',
      children: typeof book.price === 'number' ? formatCurrencyVn(book.price) : '—',
    },
  ];

  return (
    <div className="book-detail-page">
      {backButton}

      <section aria-labelledby="book-detail-title">
        <Row gutter={[24, 24]}>
          <Col xs={24} md={8} lg={6}>
            <div className="book-detail-cover">
              <BookCover coverUrl={book.coverUrl} title={book.title} />
            </div>
          </Col>

          <Col xs={24} md={16} lg={18}>
            <Typography.Title level={2} id="book-detail-title" className="book-detail-title">
              {book.title}
            </Typography.Title>

            <Space size="small" wrap className="book-detail-availability">
              {isAvailable ? (
                <Tag color="success">Còn sách</Tag>
              ) : (
                <Tag color="error">Hết sách</Tag>
              )}
              <Typography.Text strong>
                {`${availableCopies}/${totalCopies} bản sẵn sàng`}
              </Typography.Text>
            </Space>

            {canReserveOwn ? (
              <ReserveBookAction
                bookId={book.id}
                enabled={!isAvailable}
                onBookRefresh={refreshBook}
              />
            ) : null}

            <Descriptions bordered column={DESCRIPTIONS_COLUMN} items={detailItems} />

            <div className="book-detail-description-block">
              <Typography.Title level={4}>Mô tả</Typography.Title>
              <Typography.Paragraph className="book-detail-description">
                {descriptionText}
              </Typography.Paragraph>
            </div>
          </Col>
        </Row>
      </section>

      {similarBooks.length > 0 ? (
        <section aria-labelledby="book-similar-title">
          <Typography.Title level={3} id="book-similar-title" className="book-similar-title">
            Sách tương tự
          </Typography.Title>
          <Row gutter={[16, 16]}>
            {similarBooks.map((similarBook) => (
              <Col key={similarBook.id} xs={12} sm={12} md={8} lg={6}>
                <BookCard book={similarBook} linkState={{ from: backTarget }} />
              </Col>
            ))}
          </Row>
        </section>
      ) : null}
    </div>
  );
}
