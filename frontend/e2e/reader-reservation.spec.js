import { expect, test } from '@playwright/test';
import {
  getAccessToken,
  getDemoCredentials,
  loginThroughKeycloakUi,
  openMenuLink,
} from './helpers/auth.js';
import {
  cleanupLibraryFixture,
  createApiClient,
  createBookWithCopy,
  createTestReader,
  createUniqueTag,
} from './helpers/testData.js';

// FR-01, FR-15, FR-16, FR-30, FR-32 (SCR-03, SCR-04, SCR-06):
// Độc giả tra cứu đầu sách đã hết bản sẵn sàng, đặt trước để giữ chỗ trong hàng đợi,
// kiểm tra trạng thái ở "Sách của tôi" tab "Đặt trước" và hủy đặt trước khi không còn nhu cầu.
test('độc giả tra cứu sách hết, đặt trước và hủy ở Sách của tôi', async ({ page, baseURL }) => {
  const tag = createUniqueTag();
  const librarianCredentials = getDemoCredentials('librarian');
  const readerCredentials = getDemoCredentials('reader');

  let librarianApi = null;
  let readerApi = null;
  let fixture = null;
  let borrower = null;
  let reservationId = null;

  try {
    const [librarianToken, readerToken] = await Promise.all([
      getAccessToken({ ...librarianCredentials, baseURL }),
      getAccessToken({ ...readerCredentials, baseURL }),
    ]);
    librarianApi = createApiClient({ baseURL, token: librarianToken });
    readerApi = createApiClient({ baseURL, token: readerToken });

    // Đảm bảo hồ sơ độc giả của docgia01 đã tồn tại trước khi kiểm thử đặt trước.
    await readerApi.get('/me');

    // Tạo sách mới có 1 bản sao và cho một độc giả thử khác mượn để sách về trạng thái hết bản sẵn sàng.
    fixture = await createBookWithCopy(librarianApi, {
      tag,
      titlePrefix: 'Sách đặt trước E2E',
      barcodePrefix: 'E2E-RES',
    });
    borrower = await createTestReader(librarianApi, {
      tag,
      fullNamePrefix: 'Độc giả giữ sách E2E',
    });
    await librarianApi.post('/loans', {
      cardNumber: borrower.cardNumber,
      barcodes: [fixture.copy.barcode],
    });

    await loginThroughKeycloakUi(page, readerCredentials);

    // SCR-03: tra cứu đầu sách bằng ISBN duy nhất và mở trang chi tiết.
    await openMenuLink(page, 'Tra cứu sách');
    await expect(page.getByRole('heading', { name: 'Tra cứu sách' })).toBeVisible();
    await page.getByLabel('Từ khóa tìm kiếm').fill(fixture.book.isbn);
    await page.getByRole('button', { name: 'Tìm kiếm' }).click();

    const bookCardLink = page.getByRole('link', { name: new RegExp(fixture.book.title) });
    await expect(bookCardLink).toBeVisible();
    await expect(bookCardLink).toContainText('Hết sách');
    await bookCardLink.click();

    // SCR-04: kiểm trạng thái 0/1 bản sẵn sàng và bấm Đặt trước.
    await expect(page.getByRole('heading', { name: fixture.book.title })).toBeVisible();
    await expect(page.getByText('0/1 bản sẵn sàng')).toBeVisible();

    const reserveButton = page.getByRole('button', { name: 'Đặt trước', exact: true });
    await expect(reserveButton).toBeEnabled();

    const [reserveResponse] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === '/api/me/reservations' &&
          response.request().method() === 'POST',
      ),
      reserveButton.click(),
    ]);
    expect(reserveResponse.status()).toBe(201);
    const createdReservation = await reserveResponse.json();
    reservationId = createdReservation?.id ?? null;

    await expect(page.getByText('Đã đặt trước sách')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Đã đặt trước', exact: true })).toBeDisabled();

    // SCR-06: mở "Sách của tôi" > tab "Đặt trước", kiểm hàng đợi rồi hủy.
    await openMenuLink(page, 'Sách của tôi');
    await expect(page.getByRole('heading', { name: 'Sách của tôi' })).toBeVisible();
    await page.getByRole('tab', { name: 'Đặt trước' }).click();

    const reservationRow = page.getByRole('row', { name: new RegExp(fixture.book.title) });
    await expect(reservationRow).toBeVisible();
    await expect(reservationRow).toContainText('Đang chờ');

    const cancelButton = reservationRow.getByRole('button', {
      name: `Hủy đặt trước ${fixture.book.title}`,
    });
    await cancelButton.click();
    await page.getByRole('button', { name: 'Xác nhận', exact: true }).click();

    await expect(page.getByText('Đã hủy đặt trước')).toBeVisible();
    await expect(reservationRow).toContainText('Đã hủy');
    await expect(cancelButton).toHaveCount(0);
    reservationId = null;
  } finally {
    await cleanupLibraryFixture({
      librarianApi,
      readerApi,
      reservationId,
      barcode: fixture?.copy?.barcode,
      copyId: fixture?.copy?.id,
      bookId: fixture?.book?.id,
      categoryId: fixture?.category?.id,
      authorId: fixture?.author?.id,
      publisherId: fixture?.publisher?.id,
      readerId: borrower?.id,
    });
  }
});
