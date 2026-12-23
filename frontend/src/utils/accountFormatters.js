const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const READER_TYPE_LABELS = {
  STUDENT: 'Sinh viên',
  LECTURER: 'Giảng viên',
};

const ROLE_LABELS = {
  ADMIN: 'Quản trị viên',
  LIBRARIAN: 'Thủ thư',
  READER: 'Độc giả',
};

export function formatDateVn(isoDateString) {
  if (typeof isoDateString !== 'string') {
    return '';
  }
  const match = ISO_DATE_PATTERN.exec(isoDateString.trim());
  if (!match) {
    return isoDateString;
  }
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}

export function getLocalIsoDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isCardExpired(cardExpiryDate, today = new Date()) {
  if (typeof cardExpiryDate !== 'string') {
    return false;
  }
  const trimmed = cardExpiryDate.trim();
  if (!ISO_DATE_PATTERN.test(trimmed)) {
    return false;
  }
  const todayIso = typeof today === 'string' ? today : getLocalIsoDate(today);
  return trimmed < todayIso;
}

export function getReaderTypeLabel(readerType) {
  if (!readerType) {
    return '';
  }
  return READER_TYPE_LABELS[readerType] || readerType;
}

export function getRoleLabel(roleName) {
  if (!roleName) {
    return '';
  }
  return ROLE_LABELS[roleName] || roleName;
}

export function getReaderCardStatus(reader, today = new Date()) {
  if (!reader) {
    return { label: '', color: 'default', isExpired: false };
  }

  const expired = isCardExpired(reader.cardExpiryDate, today);

  if (reader.status === 'LOCKED') {
    return { label: 'Đã khóa', color: 'error', isExpired: expired };
  }
  if (expired) {
    return { label: 'Hết hạn', color: 'warning', isExpired: true };
  }
  if (reader.status === 'ACTIVE') {
    return { label: 'Đang hoạt động', color: 'success', isExpired: false };
  }
  return { label: reader.status || '', color: 'default', isExpired: expired };
}
