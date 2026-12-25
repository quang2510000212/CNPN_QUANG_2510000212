import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchFines, payFine } from './finesApi';
import { updateLoanRules } from './loanRulesApi';
import {
  createLoan,
  exportLoans,
  fetchLoanEligibility,
  fetchOpenLoanItem,
  returnLoanItems,
} from './loansApi';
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

describe('loansApi exportLoans (FR-39)', () => {
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  afterEach(() => {
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  // FR-39, Hợp đồng API mục 6: xuất Excel phiếu mượn gọi GET /api/loans/export chỉ kèm readerQuery, status, overdue=true, bỏ page/size/sort và truyền signal.
  it('gọi GET /api/loans/export với readerQuery, status, overdue=true và bỏ page/size/sort', async () => {
    URL.createObjectURL = vi.fn().mockReturnValue('blob:loans-export');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response('xlsx', {
          status: 200,
          headers: { 'content-disposition': 'attachment; filename="loans.xlsx"' },
        }),
      )
      .mockResolvedValueOnce(new Response('xlsx', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const controller = new AbortController();
    const firstResult = await exportLoans(
      {
        readerQuery: '  DG000012  ',
        status: 'OPEN',
        overdue: true,
        page: 2,
        size: 50,
        sort: 'borrowedDate,desc',
      },
      { signal: controller.signal },
    );

    const firstUrl = new URL(fetchMock.mock.calls[0][0], 'http://localhost');
    expect(firstUrl.pathname).toBe('/api/loans/export');
    expect(Array.from(firstUrl.searchParams.keys())).toEqual(['readerQuery', 'status', 'overdue']);
    expect(firstUrl.searchParams.get('readerQuery')).toBe('DG000012');
    expect(firstUrl.searchParams.get('status')).toBe('OPEN');
    expect(firstUrl.searchParams.get('overdue')).toBe('true');
    expect(fetchMock.mock.calls[0][1].method).toBe('GET');
    expect(fetchMock.mock.calls[0][1].signal).toBe(controller.signal);
    expect(firstResult.filename).toBe('loans.xlsx');

    // Khi bộ lọc trống hoặc overdue là false thì không gửi tham số lọc hay phân trang.
    await exportLoans({
      readerQuery: '   ',
      status: null,
      overdue: false,
      page: 1,
      size: 20,
      sort: 'id,asc',
    });
    expect(fetchMock.mock.calls[1][0]).toBe('/api/loans/export');
  });

  // FR-39, Hợp đồng API mục 1: khi máy chủ không trả Content-Disposition thì lưu file với tên dự phòng danh-sach-phieu-muon.xlsx.
  it('dùng tên file dự phòng danh-sach-phieu-muon.xlsx khi thiếu header', async () => {
    URL.createObjectURL = vi.fn().mockReturnValue('blob:loans-fallback');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const fetchMock = vi.fn().mockResolvedValueOnce(new Response('xlsx', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await exportLoans();

    expect(fetchMock.mock.calls[0][0]).toBe('/api/loans/export');
    expect(result.filename).toBe('danh-sach-phieu-muon.xlsx');
  });
});
