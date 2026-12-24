import { Link } from 'react-router-dom';
import { Card, Tag } from 'antd';
import { BookCover } from './BookCover';
import './BookCard.css';

function formatAuthors(authors) {
  if (!Array.isArray(authors) || authors.length === 0) {
    return 'Chưa rõ tác giả';
  }
  const names = authors.map((author) => author?.name).filter(Boolean);
  return names.length > 0 ? names.join(', ') : 'Chưa rõ tác giả';
}

/** Thẻ sách dùng chung cho Trang chủ, Tra cứu và Sách tương tự (SCR-02, SCR-03, SCR-04). */
export function BookCard({ book, linkState = undefined }) {
  const availableCopies = typeof book.availableCopies === 'number' ? book.availableCopies : 0;
  const isAvailable = availableCopies > 0;
  const authorsText = formatAuthors(book.authors);
  const detailPath = `/sach/${encodeURIComponent(book.id)}`;

  return (
    <Link to={detailPath} state={linkState} className="book-card-link">
      <Card
        hoverable
        className="book-card"
        cover={
          <div className="book-card-cover">
            <BookCover coverUrl={book.coverUrl} title={book.title} />
          </div>
        }
      >
        <div className="book-card-title" title={book.title}>
          {book.title}
        </div>
        <div className="book-card-authors" title={authorsText}>
          {authorsText}
        </div>
        <div className="book-card-status">
          {isAvailable ? (
            <Tag color="success">{`Còn ${availableCopies} bản`}</Tag>
          ) : (
            <Tag color="error">Hết sách</Tag>
          )}
        </div>
      </Card>
    </Link>
  );
}
