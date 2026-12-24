import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { appTheme } from '../theme/themeConfig';
import { BookCard } from './BookCard';

function DetailProbe() {
  const location = useLocation();
  return (
    <div>
      <div data-testid="detail-path">{location.pathname}</div>
      <div data-testid="detail-from">{location.state?.from || ''}</div>
    </div>
  );
}

function renderCard(book, linkState) {
  return render(
    <ConfigProvider
      locale={viVN}
      theme={{ ...appTheme, token: { ...appTheme.token, motion: false } }}
    >
      <MemoryRouter initialEntries={['/tra-cuu?q=java']}>
        <Routes>
          <Route path="/tra-cuu" element={<BookCard book={book} linkState={linkState} />} />
          <Route path="/sach/:id" element={<DetailProbe />} />
        </Routes>
      </MemoryRouter>
    </ConfigProvider>,
  );
}

describe('BookCard (FR-15, SCR-02, SCR-03, SCR-04)', () => {
  // FR-15, 04-thiet-ke-ui mục 4: thẻ sách dùng chung phải hiển thị tên, tác giả và chữ trạng thái "Còn n bản" hoặc "Hết sách".
  it('hiển thị đúng tên sách, tác giả và nhãn Còn n bản hoặc Hết sách', () => {
    const availableBook = {
      id: 10,
      title: 'Clean Code',
      authors: [{ id: 1, name: 'Robert C. Martin' }],
      coverUrl: null,
      availableCopies: 3,
      totalCopies: 5,
    };

    const { unmount } = renderCard(availableBook);
    expect(screen.getByText('Clean Code')).toBeInTheDocument();
    expect(screen.getByText('Robert C. Martin')).toBeInTheDocument();
    expect(screen.getByText('Còn 3 bản')).toBeInTheDocument();
    expect(screen.queryByText('Hết sách')).not.toBeInTheDocument();
    unmount();

    const outOfStockBook = {
      id: 11,
      title: 'Số đỏ',
      authors: [{ id: 2, name: 'Vũ Trọng Phụng' }],
      coverUrl: null,
      availableCopies: 0,
      totalCopies: 2,
    };

    renderCard(outOfStockBook);
    expect(screen.getByText('Số đỏ')).toBeInTheDocument();
    expect(screen.getByText('Vũ Trọng Phụng')).toBeInTheDocument();
    expect(screen.getByText('Hết sách')).toBeInTheDocument();
  });

  // FR-15, 04-thiet-ke-ui mục 1: thẻ sách phải thao tác được bằng bàn phím (Tab, Enter) và chuyển sang /sach/:id kèm state quay lại.
  it('hỗ trợ điều hướng bằng bàn phím sang /sach/:id và truyền trạng thái quay lại', async () => {
    const user = userEvent.setup();
    const book = {
      id: 42,
      title: 'Thiết kế hệ thống',
      authors: [
        { id: 1, name: 'Tác giả A' },
        { id: 2, name: 'Tác giả B' },
      ],
      coverUrl: null,
      availableCopies: 1,
      totalCopies: 1,
    };

    renderCard(book, { from: '/tra-cuu?q=java' });

    await user.tab();
    const link = screen.getByRole('link', { name: /Thiết kế hệ thống/i });
    expect(link).toHaveFocus();
    expect(link).toHaveAttribute('href', '/sach/42');

    await user.keyboard('{Enter}');

    expect(screen.getByTestId('detail-path')).toHaveTextContent('/sach/42');
    expect(screen.getByTestId('detail-from')).toHaveTextContent('/tra-cuu?q=java');
  });
});
