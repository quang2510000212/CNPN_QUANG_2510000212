import { useState } from 'react';
import { BookOutlined } from '@ant-design/icons';

const COVER_RATIO = 3 / 4;

/** Ảnh bìa; chưa có ảnh hoặc tải lỗi thì hiện ảnh thay thế (FR-13). */
export function BookCover({ coverUrl, title, width = '100%' }) {
  const [failedUrl, setFailedUrl] = useState(null);
  const frameStyle = {
    width,
    aspectRatio: COVER_RATIO,
    display: 'block',
    objectFit: 'cover',
    borderRadius: 6,
  };

  if (coverUrl && failedUrl !== coverUrl) {
    return (
      <img
        src={coverUrl}
        alt={`Bìa sách ${title}`}
        loading="lazy"
        style={frameStyle}
        onError={() => setFailedUrl(coverUrl)}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={`Chưa có ảnh bìa sách ${title}`}
      style={{
        ...frameStyle,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#F5F5F5',
        color: '#595959',
        fontSize: 24,
      }}
    >
      <BookOutlined aria-hidden />
    </div>
  );
}
