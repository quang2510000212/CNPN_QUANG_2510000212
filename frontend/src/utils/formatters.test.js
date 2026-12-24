import { expect, it } from 'vitest';
import { formatCurrencyVn, formatDateTimeVn } from './formatters';

it('định dạng tiền theo thiết kế giao diện mục 1', () => {
  expect(formatCurrencyVn(30000)).toBe('30.000 đ');
});

// FSD mục 2: ngày giờ theo Asia/Ho_Chi_Minh, không theo múi giờ của máy.
it('đổi thời điểm sang giờ Việt Nam', () => {
  expect(formatDateTimeVn('2027-01-14T18:30:05Z')).toBe('15/01/2027 01:30:05');
});
