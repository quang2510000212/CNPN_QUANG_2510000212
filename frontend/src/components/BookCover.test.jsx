import { expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { BookCover } from './BookCover';

// FR-13: ảnh tải lỗi không được để lại ô ảnh vỡ; đổi sang ảnh mới thì phải thử tải lại.
it('hiện ảnh thay thế khi chưa có ảnh hoặc tải lỗi, và thử lại khi có ảnh mới', () => {
  const { rerender } = render(<BookCover coverUrl={null} title="Số đỏ" />);
  expect(screen.getByRole('img', { name: 'Chưa có ảnh bìa sách Số đỏ' })).toBeInTheDocument();

  rerender(<BookCover coverUrl="/api/books/1/cover?v=1" title="Số đỏ" />);
  fireEvent.error(screen.getByRole('img', { name: 'Bìa sách Số đỏ' }));
  expect(screen.getByRole('img', { name: 'Chưa có ảnh bìa sách Số đỏ' })).toBeInTheDocument();

  rerender(<BookCover coverUrl="/api/books/1/cover?v=2" title="Số đỏ" />);
  expect(screen.getByRole('img', { name: 'Bìa sách Số đỏ' })).toBeInTheDocument();
});
