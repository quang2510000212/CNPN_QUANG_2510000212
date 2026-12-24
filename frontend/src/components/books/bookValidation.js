export const MAX_COVER_FILE_SIZE_BYTES = 2 * 1024 * 1024;
export const MAX_IMPORT_FILE_SIZE_BYTES = 5 * 1024 * 1024;
export const PRICE_POSITIVE_MESSAGE = 'Giá sách phải lớn hơn 0';

const ALLOWED_COVER_MIME_TYPES = new Set(['image/jpeg', 'image/png']);
const ALLOWED_COVER_EXTENSION_PATTERN = /\.(jpe?g|png)$/i;
const XLSX_EXTENSION_PATTERN = /\.xlsx$/i;

export const EMPTY_BOOK_FORM_VALUES = {
  isbn: '',
  title: '',
  authorIds: [],
  categoryId: undefined,
  publisherId: undefined,
  publishYear: undefined,
  price: undefined,
  description: '',
};

export function mapBookDetailToFormValues(detail) {
  return {
    isbn: detail?.isbn || '',
    title: detail?.title || '',
    authorIds: Array.isArray(detail?.authors) ? detail.authors.map((author) => author.id) : [],
    categoryId: detail?.category?.id ?? undefined,
    publisherId: detail?.publisher?.id ?? undefined,
    publishYear: detail?.publishYear ?? undefined,
    price: detail?.price ?? undefined,
    description: detail?.description || '',
  };
}

export function validateBookPrice(_, value) {
  if (value === undefined || value === null || value === '') {
    return Promise.reject(new Error(PRICE_POSITIVE_MESSAGE));
  }
  const numericValue = Number(value);
  if (!Number.isInteger(numericValue) || numericValue <= 0) {
    return Promise.reject(new Error(PRICE_POSITIVE_MESSAGE));
  }
  return Promise.resolve();
}

export function validatePublishYear(_, value) {
  if (value === undefined || value === null || value === '') {
    return Promise.reject(new Error('Vui lòng nhập năm xuất bản.'));
  }
  const numericValue = Number(value);
  if (!Number.isInteger(numericValue) || numericValue <= 0) {
    return Promise.reject(new Error('Năm xuất bản phải là số nguyên dương.'));
  }
  return Promise.resolve();
}

export function validateCoverFile(file) {
  if (!file) {
    return null;
  }
  const mimeType = typeof file.type === 'string' ? file.type.toLowerCase() : '';
  const hasValidMime = mimeType ? ALLOWED_COVER_MIME_TYPES.has(mimeType) : false;
  const hasValidExtension =
    typeof file.name === 'string' && ALLOWED_COVER_EXTENSION_PATTERN.test(file.name);
  const isAllowedType = mimeType ? hasValidMime : hasValidExtension;

  if (!isAllowedType) {
    return 'Chỉ chấp nhận ảnh định dạng JPG hoặc PNG.';
  }
  if (file.size > MAX_COVER_FILE_SIZE_BYTES) {
    return 'Kích thước ảnh bìa tối đa 2 MB.';
  }
  return null;
}

export function createPreviewObjectUrl(file) {
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    return URL.createObjectURL(file);
  }
  return null;
}

export function revokePreviewObjectUrl(url) {
  if (url && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(url);
  }
}

export function validateImportExcelFile(file) {
  if (!file) {
    return null;
  }
  const hasXlsxExtension = typeof file.name === 'string' && XLSX_EXTENSION_PATTERN.test(file.name);
  if (!hasXlsxExtension) {
    return 'Chỉ chấp nhận file Excel định dạng .xlsx.';
  }
  if (file.size > MAX_IMPORT_FILE_SIZE_BYTES) {
    return 'Kích thước file import tối đa 5 MB.';
  }
  return null;
}
