import { afterEach, expect, it, vi } from 'vitest';
import { fetchFines, payFine } from './finesApi';
import { updateLoanRules } from './loanRulesApi';
import { createLoan, fetchLoanEligibility, fetchOpenLoanItem, returnLoanItems } from './loansApi';
import { fetchMyLoanItems, renewMyLoanItem } from './myLoansApi';

afterEach(() => vi.unstubAllGlobals());

// Hợp đồng API mục 6 đến 8: sai đường dẫn hay phương thức thì cả quầy mượn trả không dùng được.
it('gọi đúng đường dẫn, phương thức và nội dung của mượn, trả, phạt', async () => {
  const fetchMock = vi.fn(async () => new Response('{}'));
  vi.stubGlobal('fetch', fetchMock);

  await fetchLoanEligibility('DG000012');
  await createLoan({ cardNumber: 'DG000012', barcodes: ['A 1'] });
  await fetchOpenLoanItem('A 1');
  await returnLoanItems([{ loanItemId: 3, condition: 'GOOD' }]);
  await updateLoanRules({ loanDays: 14 });
  await fetchFines({ status: 'UNPAID', readerQuery: '', page: 0 });
  await payFine(7);
  await fetchMyLoanItems({ status: 'OPEN' });
  await renewMyLoanItem(3);

  expect(fetchMock.mock.calls.map(([url, init]) => [init.method, url, init.body])).toEqual([
    ['GET', '/api/loans/eligibility?cardNumber=DG000012', undefined],
    ['POST', '/api/loans', '{"cardNumber":"DG000012","barcodes":["A 1"]}'],
    ['GET', '/api/loan-items/open?barcode=A+1', undefined],
    ['POST', '/api/returns', '{"items":[{"loanItemId":3,"condition":"GOOD"}]}'],
    ['PUT', '/api/loan-rules', '{"loanDays":14}'],
    ['GET', '/api/fines?status=UNPAID&page=0', undefined],
    ['POST', '/api/fines/7/pay', undefined],
    ['GET', '/api/me/loan-items?status=OPEN', undefined],
    ['POST', '/api/me/loan-items/3/renew', undefined],
  ]);
});
