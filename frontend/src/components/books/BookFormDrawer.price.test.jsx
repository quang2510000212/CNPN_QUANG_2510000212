import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { appTheme } from '../../theme/themeConfig';
import { BookFormDrawer } from './BookFormDrawer';
import { parseBookPriceInput } from './bookValidation';

function createJsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => JSON.stringify(data),
  };
}

const CATALOG_OPTIONS = {
  categoryOptions: {
    options: [{ value: 1, label: 'Thể loại Văn học' }],
    isLoading: false,
    error: null,
    reload: vi.fn(),
  },
  authorOptions: {
    options: [{ value: 10, label: 'Tác giả Vũ Trọng Phụng' }],
    isLoading: false,
    error: null,
    reload: vi.fn(),
  },
  publisherOptions: {
    options: [{ value: 20, label: 'NXB Văn Học' }],
    isLoading: false,
    error: null,
    reload: vi.fn(),
  },
};

function createBookDetail(price = 75000) {
  return {
    id: 1,
    isbn: '9786040000011',
    title: 'Số đỏ',
    authors: [{ id: 10, name: 'Vũ Trọng Phụng' }],
    category: { id: 1, name: 'Văn học' },
    publisher: { id: 20, name: 'NXB Văn Học' },
    publishYear: 2020,
    coverUrl: null,
    totalCopies: 5,
    availableCopies: 3,
    description: 'Mô tả sách',
    price,
  };
}

function renderEditDrawer({ onSaved = vi.fn(), onClose = vi.fn() } = {}) {
  return render(
    <ConfigProvider
      locale={viVN}
      theme={{ ...appTheme, token: { ...appTheme.token, motion: false } }}
    >
      <AntdApp>
        <BookFormDrawer
          editingBookId={1}
          {...CATALOG_OPTIONS}
          onSaved={onSaved}
          onClose={onClose}
        />
      </AntdApp>
    </ConfigProvider>,
  );
}

describe('BookFormDrawer - Giá sách VND (FR-12, CH-04, CQ2-72)', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  // FR-12, CH-04: không đổi các chuỗi sai định dạng nghìn, số thập phân, ký hiệu khoa học hoặc dấu phẩy thành số.
  it.each(['12.5', '12.00', '0.500', '1.25.000', '-5', 'abc', '1e5', '85,000'])(
    'giữ nguyên chuỗi thô cho giá trị không hợp lệ "%s"',
    (raw) => {
      expect(parseBookPriceInput(raw)).toBe(raw);
    },
  );

  // FR-12, CH-04: mở sách giá 75000 để sửa thì ô hiển thị "75.000" và PUT gửi đúng price 75000.
  it('hiển thị "75.000" khi mở sửa sách giá 75000 và gửi PUT với price 75000', async () => {
    const putBodies = [];
    globalThis.fetch = vi.fn(async (url, options = {}) => {
      if (url === '/api/books/1' && options.method === 'PUT') {
        const body = JSON.parse(options.body);
        putBodies.push(body);
        return createJsonResponse({ ...createBookDetail(body.price), ...body });
      }
      return createJsonResponse(createBookDetail(75000));
    });

    renderEditDrawer();

    const priceInput = await screen.findByLabelText('Giá sách (VND)');
    expect(priceInput).toHaveValue('75.000');

    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => {
      expect(putBodies).toHaveLength(1);
    });
    expect(putBodies[0].price).toBe(75000);
  });

  // FR-12, CH-04: các chuỗi giá hợp lệ ("85000", "85.000", "1.250.000") phải gửi đúng số nguyên VND trong payload.
  it.each([
    ['85000', 85000],
    ['85.000', 85000],
    ['1.250.000', 1250000],
  ])('gửi đúng payload price=%d khi nhập "%s"', async (rawInput, expectedPrice) => {
    const putBodies = [];
    globalThis.fetch = vi.fn(async (url, options = {}) => {
      if (url === '/api/books/1' && options.method === 'PUT') {
        const body = JSON.parse(options.body);
        putBodies.push(body);
        return createJsonResponse({ ...createBookDetail(body.price), ...body });
      }
      return createJsonResponse(createBookDetail(75000));
    });

    renderEditDrawer();

    const priceInput = await screen.findByLabelText('Giá sách (VND)');
    fireEvent.change(priceInput, { target: { value: rawInput } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => {
      expect(putBodies).toHaveLength(1);
    });
    expect(putBodies[0].price).toBe(expectedPrice);
  });

  // FR-12, CH-04: giá không hợp lệ ("0", "-5", "abc", "", "12.5") phải báo lỗi và không gửi request ghi.
  it.each(['0', '-5', 'abc', '', '12.5'])(
    'báo lỗi và không gửi request ghi khi giá là "%s"',
    async (invalidInput) => {
      const writeCalls = [];
      globalThis.fetch = vi.fn(async (_, options = {}) => {
        if (options.method && options.method !== 'GET') {
          writeCalls.push(options);
        }
        return createJsonResponse(createBookDetail(75000));
      });

      renderEditDrawer();

      const priceInput = await screen.findByLabelText('Giá sách (VND)');
      fireEvent.change(priceInput, { target: { value: invalidInput } });
      fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));

      await waitFor(() => {
        expect(screen.getByText('Giá sách phải lớn hơn 0')).toBeInTheDocument();
      });
      expect(writeCalls).toHaveLength(0);
    },
  );

  // FR-12, CH-04: gõ từng ký tự "85.000" không nhấp nháy lỗi lúc đang gõ dở "85." và lưu thành 85000.
  it('gõ từng ký tự "85.000" bằng userEvent.type không nhấp nháy lỗi và lưu đúng 85000', async () => {
    const user = userEvent.setup();
    const putBodies = [];
    globalThis.fetch = vi.fn(async (url, options = {}) => {
      if (url === '/api/books/1' && options.method === 'PUT') {
        const body = JSON.parse(options.body);
        putBodies.push(body);
        return createJsonResponse({ ...createBookDetail(body.price), ...body });
      }
      return createJsonResponse(createBookDetail(75000));
    });

    renderEditDrawer();

    const priceInput = await screen.findByLabelText('Giá sách (VND)');
    await user.clear(priceInput);
    await user.type(priceInput, '85.');
    expect(screen.queryByText('Giá sách phải lớn hơn 0')).not.toBeInTheDocument();

    await user.type(priceInput, '000');
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => {
      expect(putBodies).toHaveLength(1);
    });
    expect(putBodies[0].price).toBe(85000);
  });

  // FR-12, CH-04: focus vào ô đang hiện "85.000" chuyển về chữ số liền "85000", xóa bớt một ký tự lưu thành 8500.
  it('focus rồi xóa bớt một ký tự của giá "85.000" lưu thành 8500', async () => {
    const user = userEvent.setup();
    const putBodies = [];
    globalThis.fetch = vi.fn(async (url, options = {}) => {
      if (url === '/api/books/1' && options.method === 'PUT') {
        const body = JSON.parse(options.body);
        putBodies.push(body);
        return createJsonResponse({ ...createBookDetail(body.price), ...body });
      }
      return createJsonResponse(createBookDetail(85000));
    });

    renderEditDrawer();

    const priceInput = await screen.findByLabelText('Giá sách (VND)');
    expect(priceInput).toHaveValue('85.000');

    await user.click(priceInput);
    expect(priceInput).toHaveValue('85000');

    await user.keyboard('{Backspace}');
    expect(priceInput).toHaveValue('8500');

    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => {
      expect(putBodies).toHaveLength(1);
    });
    expect(putBodies[0].price).toBe(8500);
  });

  // FR-12, CH-04: lỗi đã hiện phải tự hết khi người dùng sửa lại thành giá hợp lệ.
  it('xóa thông báo lỗi giá ngay khi người dùng nhập lại giá hợp lệ', async () => {
    globalThis.fetch = vi.fn(async () => createJsonResponse(createBookDetail(75000)));

    renderEditDrawer();

    const priceInput = await screen.findByLabelText('Giá sách (VND)');
    fireEvent.change(priceInput, { target: { value: '12.5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => {
      expect(screen.getByText('Giá sách phải lớn hơn 0')).toBeInTheDocument();
    });

    fireEvent.change(priceInput, { target: { value: '85.000' } });
    await waitFor(() => {
      expect(screen.queryByText('Giá sách phải lớn hơn 0')).not.toBeInTheDocument();
    });
  });
});
