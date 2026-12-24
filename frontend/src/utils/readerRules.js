export const READER_FULL_NAME_MAX_LENGTH = 255;
export const READER_PHONE_MAX_LENGTH = 20;

export const READER_FULL_NAME_RULES = [
  { required: true, whitespace: true, message: 'Vui lòng nhập họ tên.' },
  {
    max: READER_FULL_NAME_MAX_LENGTH,
    message: `Họ tên không được vượt quá ${READER_FULL_NAME_MAX_LENGTH} ký tự.`,
  },
];

export const READER_PHONE_RULES = [
  { max: READER_PHONE_MAX_LENGTH, message: 'Số điện thoại không hợp lệ' },
];
