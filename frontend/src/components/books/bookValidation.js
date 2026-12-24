export const PRICE_POSITIVE_MESSAGE = 'Giá sách phải lớn hơn 0';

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
