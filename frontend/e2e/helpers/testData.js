import { randomBytes, randomInt } from 'node:crypto';
import { resolveBaseUrl } from './auth.js';

export function createUniqueTag() {
  const timestamp = Date.now().toString(36).toUpperCase();
  const randomPart = randomBytes(2).toString('hex').toUpperCase();
  return `${timestamp.slice(-6)}${randomPart}`;
}

export function createValidIsbn13() {
  const timePart = String(Date.now()).slice(-6);
  const randomPart = String(randomInt(0, 1000)).padStart(3, '0');
  const prefix = `978${timePart}${randomPart}`;
  let sum = 0;
  for (let index = 0; index < 12; index += 1) {
    sum += Number(prefix[index]) * (index % 2 === 0 ? 1 : 3);
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  return `${prefix}${checkDigit}`;
}

export function createFutureIsoDate(daysAhead = 365) {
  const target = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  const year = target.getUTCFullYear();
  const month = String(target.getUTCMonth() + 1).padStart(2, '0');
  const day = String(target.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Tên vai trò khớp ^[A-Z][A-Z0-9_]{2,30}$ (tối đa 31 ký tự). */
export function createRoleName(tag) {
  const alphanumeric = String(tag)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  return `E2E_ROLE_${alphanumeric.slice(0, 18)}`;
}

export function createApiClient({ baseURL, token }) {
  const apiBase = `${resolveBaseUrl(baseURL)}/api`;

  async function request(path, { method = 'GET', body, ignoreStatuses = [] } = {}) {
    const headers = {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    };
    let requestBody;
    if (body !== undefined && body !== null) {
      headers['Content-Type'] = 'application/json';
      requestBody = JSON.stringify(body);
    }

    const response = await fetch(`${apiBase}${path}`, {
      method,
      headers,
      body: requestBody,
    });

    if (ignoreStatuses.includes(response.status)) {
      return null;
    }

    if (response.status === 204) {
      return null;
    }

    const text = await response.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }

    if (!response.ok) {
      const serverMessage = typeof data === 'object' && data?.message ? ` - ${data.message}` : '';
      throw new Error(`API ${method} ${path} thất bại (HTTP ${response.status})${serverMessage}`);
    }

    return data;
  }

  return {
    get: (path, options) => request(path, { ...options, method: 'GET' }),
    post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
    put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
    del: (path, options) => request(path, { ...options, method: 'DELETE' }),
  };
}

/** Tạo mới thể loại, tác giả, NXB, đầu sách và một bản sao với mã duy nhất cho từng lần chạy. */
export async function createBookWithCopy(
  api,
  { tag, price = 100000, titlePrefix = 'Sách thử E2E', barcodePrefix = 'E2E-BC' },
) {
  const category = await api.post('/categories', {
    name: `Thể loại E2E ${tag}`,
    description: null,
  });
  const author = await api.post('/authors', {
    name: `Tác giả E2E ${tag}`,
    description: null,
  });
  const publisher = await api.post('/publishers', {
    name: `NXB E2E ${tag}`,
    description: null,
  });
  const book = await api.post('/books', {
    isbn: createValidIsbn13(),
    title: `${titlePrefix} ${tag}`,
    authorIds: [author.id],
    categoryId: category.id,
    publisherId: publisher.id,
    publishYear: 2025,
    price,
    description: 'Dữ liệu kiểm thử đầu cuối tự động',
  });
  const copy = await api.post(`/books/${book.id}/copies`, {
    barcode: `${barcodePrefix}-${tag}`,
    shelfLocation: 'Kệ E2E',
  });

  return { category, author, publisher, book, copy };
}

/** Tạo độc giả thử riêng với email duy nhất và hạn thẻ còn hiệu lực. */
export async function createTestReader(
  api,
  { tag, fullNamePrefix = 'Độc giả E2E', type = 'STUDENT' },
) {
  return api.post('/readers', {
    fullName: `${fullNamePrefix} ${tag}`,
    email: `e2e.reader.${tag.toLowerCase()}@example.com`,
    phone: '0900000001',
    type,
    cardExpiryDate: createFutureIsoDate(365),
  });
}

async function runCleanupStep(action) {
  try {
    await action();
  } catch {
    // Dọn tiếp các tài nguyên còn lại nếu một bước không thực hiện được.
  }
}

/** Dọn toàn bộ phần xóa được sau test; bỏ qua lỗi 404/409 để không làm hỏng bước dọn. */
export async function cleanupLibraryFixture({
  librarianApi,
  readerApi = null,
  reservationId = null,
  barcode = null,
  copyId = null,
  bookId = null,
  categoryId = null,
  authorId = null,
  publisherId = null,
  readerId = null,
}) {
  if (readerApi && reservationId) {
    await runCleanupStep(() =>
      readerApi.post(`/me/reservations/${reservationId}/cancel`, null, {
        ignoreStatuses: [400, 404, 409],
      }),
    );
  }

  if (librarianApi && barcode) {
    await runCleanupStep(async () => {
      const openLoan = await librarianApi.get(
        `/loan-items/open?barcode=${encodeURIComponent(barcode)}`,
        { ignoreStatuses: [404] },
      );
      if (openLoan?.item?.id) {
        await librarianApi.post(
          '/returns',
          { items: [{ loanItemId: openLoan.item.id, condition: 'GOOD' }] },
          { ignoreStatuses: [400, 404, 409] },
        );
      }
    });
  }

  if (librarianApi) {
    const deletePaths = [
      copyId ? `/copies/${copyId}` : null,
      bookId ? `/books/${bookId}` : null,
      categoryId ? `/categories/${categoryId}` : null,
      authorId ? `/authors/${authorId}` : null,
      publisherId ? `/publishers/${publisherId}` : null,
    ].filter(Boolean);

    for (const deletePath of deletePaths) {
      await runCleanupStep(() => librarianApi.del(deletePath, { ignoreStatuses: [404, 409] }));
    }
  }

  if (librarianApi && readerId) {
    await runCleanupStep(() =>
      librarianApi.put(
        `/readers/${readerId}/status`,
        { status: 'LOCKED' },
        { ignoreStatuses: [404, 409] },
      ),
    );
  }
}
