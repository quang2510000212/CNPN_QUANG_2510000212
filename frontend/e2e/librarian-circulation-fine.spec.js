import { expect, test } from '@playwright/test';
import {
  chooseSelectOption,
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

// FR-01, FR-25, FR-26, FR-28, FR-29, FR-34, FR-35, FR-36 (SCR-10, SCR-11, SCR-13):
// Thủ thư lập phiếu mượn cho độc giả thử riêng (không làm nợ phạt docgia01),
// nhận trả sách ở tình trạng hư hỏng để hệ thống tạo khoản phạt, thu tiền phạt và tải biên nhận PDF.
test('thủ thư lập phiếu mượn, trả hỏng, thu phạt và tải biên nhận', async ({ page, baseURL }) => {
  const tag = createUniqueTag();
  const librarianCredentials = getDemoCredentials('librarian');

  let librarianApi = null;
  let fixture = null;
  let reader = null;

  try {
    const librarianToken = await getAccessToken({ ...librarianCredentials, baseURL });
    librarianApi = createApiClient({ baseURL, token: librarianToken });

    fixture = await createBookWithCopy(librarianApi, {
      tag,
      price: 100000,
      titlePrefix: 'Sách mượn trả E2E',
      barcodePrefix: 'E2E-CIRC',
    });
    reader = await createTestReader(librarianApi, {
      tag,
      fullNamePrefix: 'Độc giả phạt E2E',
    });

    await loginThroughKeycloakUi(page, librarianCredentials);

    // SCR-10: kiểm tra điều kiện độc giả, quét mã vạch và lập phiếu mượn.
    await openMenuLink(page, 'Lập phiếu mượn', 'Mượn trả');
    await expect(page.getByRole('heading', { name: 'Lập phiếu mượn' })).toBeVisible();

    await page.getByLabel('Mã thẻ').fill(reader.cardNumber);
    await page.getByRole('button', { name: 'Kiểm tra' }).click();
    await expect(page.getByText('Đủ điều kiện', { exact: true })).toBeVisible();
    await expect(page.getByText(reader.fullName)).toBeVisible();

    const loanBarcodeInput = page.getByLabel('Mã vạch bản sao');
    await expect(loanBarcodeInput).toBeVisible();
    await loanBarcodeInput.fill(fixture.copy.barcode);
    await loanBarcodeInput.press('Enter');
    await expect(page.getByRole('row', { name: new RegExp(fixture.copy.barcode) })).toBeVisible();

    await page.getByRole('button', { name: 'Lập phiếu' }).click();
    await expect(page.getByText('Lập phiếu mượn thành công')).toBeVisible();
    await expect(page.getByRole('cell', { name: fixture.book.title })).toBeVisible();
    await expect(page.getByRole('cell', { name: fixture.copy.barcode })).toBeVisible();

    // SCR-11: quét mã vạch trả sách, chọn tình trạng Hư hỏng và xác nhận trả để phát sinh phạt.
    await openMenuLink(page, 'Trả sách', 'Mượn trả');
    await expect(page.getByRole('heading', { name: 'Trả sách' })).toBeVisible();

    const returnBarcodeInput = page.getByLabel('Mã vạch bản sao');
    await returnBarcodeInput.fill(fixture.copy.barcode);
    await returnBarcodeInput.press('Enter');

    const returnRow = page.getByRole('row', { name: new RegExp(fixture.copy.barcode) });
    await expect(returnRow).toBeVisible();
    await expect(returnRow).toContainText(fixture.book.title);

    const conditionSelect = page.getByRole('combobox', {
      name: `Tình trạng sách ${fixture.copy.barcode}`,
    });
    await chooseSelectOption(page, conditionSelect, 'Hư hỏng');

    await page.getByRole('button', { name: 'Xác nhận trả' }).click();
    const [returnResponse] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === '/api/returns' &&
          response.request().method() === 'POST',
      ),
      page.getByRole('button', { name: 'Xác nhận', exact: true }).click(),
    ]);
    expect(returnResponse.status()).toBe(200);
    const returnResult = await returnResponse.json();
    const damagedFine = returnResult?.fines?.find((fine) => fine.type === 'DAMAGED');
    expect(damagedFine?.id).toBeTruthy();

    await expect(page.getByText('Đã xác nhận trả sách thành công')).toBeVisible();

    const goToFinesLink = page.getByRole('link', { name: 'Đi tới thu tiền phạt' });
    await expect(goToFinesLink).toBeVisible();
    await goToFinesLink.click();

    // SCR-13: lọc theo mã thẻ độc giả thử, thu khoản phạt hư hỏng và tải biên nhận PDF.
    await expect(page.getByRole('heading', { name: 'Thu tiền phạt' })).toBeVisible();
    await page.getByLabel('Tìm độc giả theo tên, mã thẻ hoặc email').fill(reader.cardNumber);
    await page.getByRole('button', { name: 'Tìm kiếm' }).click();

    const fineRow = page.getByRole('row', { name: new RegExp(fixture.copy.barcode) });
    await expect(fineRow).toBeVisible();
    await expect(fineRow).toContainText('Hư hỏng');
    await expect(fineRow).toContainText('Chưa đóng');

    await fineRow
      .getByRole('button', {
        name: `Thu tiền khoản phạt ${damagedFine.id} của ${reader.fullName}`,
      })
      .click();
    await page.getByRole('button', { name: 'Xác nhận thu', exact: true }).click();

    await expect(page.getByText(/^Đã thu .+ đ$/)).toBeVisible();
    await expect(fineRow).toContainText('Đã đóng');

    const receiptButton = fineRow.getByRole('button', {
      name: `Tải biên nhận khoản phạt ${damagedFine.id} của ${reader.fullName}`,
    });
    await expect(receiptButton).toBeEnabled();

    const [download] = await Promise.all([page.waitForEvent('download'), receiptButton.click()]);
    expect(download.suggestedFilename()).toBe(`bien-nhan-${damagedFine.id}.pdf`);
    expect(await download.failure()).toBeNull();
  } finally {
    await cleanupLibraryFixture({
      librarianApi,
      barcode: fixture?.copy?.barcode,
      copyId: fixture?.copy?.id,
      bookId: fixture?.book?.id,
      categoryId: fixture?.category?.id,
      authorId: fixture?.author?.id,
      publisherId: fixture?.publisher?.id,
      readerId: reader?.id,
    });
  }
});
