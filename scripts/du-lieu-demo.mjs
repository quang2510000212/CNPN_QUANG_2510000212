// Tạo dữ liệu demo cho nghiệm thu: sách, độc giả, phiếu mượn, khoản phạt, đặt trước.
// Chạy ở gốc repo khi hệ thống đang chạy: node scripts/du-lieu-demo.mjs
// Gọi API như người dùng thật; chỉ hai hạn trả được lùi ngày bằng SQL vì API không cho mượn trong quá khứ.
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

const APP = 'http://localhost:5173';
const OIDC = 'http://localhost:8080/realms/library/protocol/openid-connect';

function readEnvFile(path) {
  if (!existsSync(path)) return {};
  return Object.fromEntries(
    readFileSync(path, 'utf8')
      .split(/\r?\n/)
      .map((line) => line.match(/^\s*([A-Z_]+)=(.*)$/))
      .filter(Boolean)
      .map(([, key, value]) => [key, value.trim().replace(/^(['"])(.*)\1$/, '$2')]),
  );
}

const env = { ...readEnvFile('.env.example'), ...readEnvFile('.env'), ...process.env };

/** Đăng nhập Authorization Code + PKCE như trình duyệt, vì client không cho gửi mật khẩu trực tiếp. */
async function login(username, password) {
  const verifier = randomBytes(32).toString('base64url');
  const client = { client_id: 'library-web', redirect_uri: `${APP}/` };
  const query = new URLSearchParams({
    ...client,
    response_type: 'code',
    scope: 'openid',
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
  });
  const page = await fetch(`${OIDC}/auth?${query}`);
  const action = (await page.text()).match(/<form[^>]*action="([^"]+)"/)?.[1];
  if (!action) throw new Error('Không mở được trang đăng nhập. Hệ thống đã chạy chưa?');
  const cookie = page.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  const submitted = await fetch(action.replaceAll('&amp;', '&'), {
    method: 'POST',
    headers: { cookie },
    body: new URLSearchParams({ username, password }),
    redirect: 'manual',
  });
  const location = submitted.headers.get('location');
  const code = location && new URL(location).searchParams.get('code');
  if (!code) throw new Error(`Không đăng nhập được ${username}. Kiểm tra mật khẩu trong .env.`);
  const token = await fetch(`${OIDC}/token`, {
    method: 'POST',
    body: new URLSearchParams({
      ...client,
      grant_type: 'authorization_code',
      code,
      code_verifier: verifier,
    }),
  });
  if (!token.ok) throw new Error(`Không lấy được token của ${username}: HTTP ${token.status}`);
  return (await token.json()).access_token;
}

async function api(token, method, path, body) {
  const response = await fetch(`${APP}/api${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${path}: HTTP ${response.status} ${text}`);
  return text ? JSON.parse(text) : null;
}

function shiftDueDate(barcode, days) {
  const sql =
    `UPDATE loan_item SET due_date = (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + (${days})` +
    ` WHERE returned_at IS NULL AND copy_id = (SELECT id FROM book_copy WHERE barcode = '${barcode}')`;
  execFileSync(
    'docker',
    ['compose', 'exec', '-T', 'postgres', 'psql', '-U', 'library', '-d', 'library', '-qc', sql],
    { stdio: ['ignore', 'ignore', 'inherit'] },
  );
}

// Tên sách, tác giả, thể loại, nhà xuất bản, năm, giá, số bản sao.
const BOOKS = [
  ['Dế Mèn phiêu lưu ký', 'Tô Hoài', 'Văn học Việt Nam', 'NXB Kim Đồng', 2019, 65000, 3],
  ['Số đỏ', 'Vũ Trọng Phụng', 'Văn học Việt Nam', 'NXB Văn học', 2018, 80000, 2],
  ['Tắt đèn', 'Ngô Tất Tố', 'Văn học Việt Nam', 'NXB Văn học', 2017, 60000, 2],
  ['Chí Phèo', 'Nam Cao', 'Văn học Việt Nam', 'NXB Văn học', 2020, 70000, 1],
  ['Lão Hạc', 'Nam Cao', 'Văn học Việt Nam', 'NXB Kim Đồng', 2021, 45000, 2],
  ['Truyện Kiều', 'Nguyễn Du', 'Văn học Việt Nam', 'NXB Văn học', 2015, 95000, 3],
  ['Nhập môn lập trình', 'Tác giả Demo A', 'Công nghệ thông tin', 'NXB Demo', 2022, 120000, 3],
  ['Cấu trúc dữ liệu', 'Tác giả Demo A', 'Công nghệ thông tin', 'NXB Demo', 2023, 135000, 1],
  ['Cơ sở dữ liệu', 'Tác giả Demo B', 'Công nghệ thông tin', 'NXB Demo', 2021, 125000, 2],
  ['Công nghệ phần mềm', 'Tác giả Demo B', 'Công nghệ thông tin', 'NXB Demo', 2024, 150000, 1],
  ['Kinh tế học đại cương', 'Tác giả Demo C', 'Kinh tế', 'NXB Demo', 2020, 110000, 2],
  ['Nguyên lý kế toán', 'Tác giả Demo C', 'Kinh tế', 'NXB Demo', 2022, 98000, 2],
];

const READERS = [
  ['Độc giả Demo Một', 'demo.mot@example.com', 'STUDENT'],
  ['Độc giả Demo Hai', 'demo.hai@example.com', 'STUDENT'],
  ['Độc giả Demo Ba', 'demo.ba@example.com', 'LECTURER'],
];

const barcode = (book, copy) =>
  `DEMO-${String(book + 1).padStart(2, '0')}-${copy}`;

const PARTIAL_HINT =
  'Nếu lần chạy trước báo lỗi giữa chừng thì dữ liệu còn thiếu: chạy docker compose down -v' +
  ' (xóa toàn bộ dữ liệu), dựng lại hệ thống rồi chạy lại script.';

async function main() {
  const staff = await login('thuthu01', env.DEMO_LIBRARIAN_PASSWORD);
  const reader = await login('docgia01', env.DEMO_READER_PASSWORD);

  const existing = await api(staff, 'GET', '/books?q=DEMO-ISBN-01');
  if (existing.totalItems > 0) {
    console.log(`Dữ liệu demo đã có, không tạo lại. ${PARTIAL_HINT}`);
    return;
  }
  const me = await api(reader, 'GET', '/me');
  if (!me.reader) throw new Error(`docgia01 chưa có hồ sơ độc giả (${me.readerIssue}).`);

  const lookups = {};
  async function lookup(kind, name) {
    const key = `${kind}:${name}`;
    if (!lookups[key]) {
      const found = await api(staff, 'GET', `/${kind}?size=100&q=${encodeURIComponent(name)}`);
      lookups[key] =
        found.items.find((item) => item.name === name) ??
        (await api(staff, 'POST', `/${kind}`, { name }));
    }
    return lookups[key].id;
  }

  const books = [];
  for (const [index, [title, author, category, publisher, publishYear, price, copies]] of BOOKS.entries()) {
    const book = await api(staff, 'POST', '/books', {
      isbn: `DEMO-ISBN-${String(index + 1).padStart(2, '0')}`,
      title,
      authorIds: [await lookup('authors', author)],
      categoryId: await lookup('categories', category),
      publisherId: await lookup('publishers', publisher),
      publishYear,
      price,
      description: 'Dữ liệu demo.',
    });
    for (let copy = 1; copy <= copies; copy += 1) {
      await api(staff, 'POST', `/books/${book.id}/copies`, {
        barcode: barcode(index, copy),
        shelfLocation: `Kệ ${String.fromCharCode(65 + (index % 4))}${copy}`,
      });
    }
    books.push(book);
  }

  const cardExpiryDate = `${new Date().getFullYear() + 1}-12-31`;
  const cards = [];
  for (const [fullName, email, type] of READERS) {
    const created = await api(staff, 'POST', '/readers', {
      fullName, email, phone: null, type, cardExpiryDate,
    });
    cards.push(created.cardNumber);
  }

  const lend = (cardNumber, ...barcodes) =>
    api(staff, 'POST', '/loans', { cardNumber, barcodes });

  // docgia01 có hai cuốn đang mượn, một cuốn đang chờ.
  await lend(me.reader.cardNumber, barcode(0, 1), barcode(6, 1));
  await lend(cards[0], barcode(9, 1), barcode(1, 1));
  await api(reader, 'POST', '/me/reservations', { bookId: books[9].id });
  // Một phiếu quá hạn 3 ngày và một khoản phạt hư hỏng chưa thu.
  await lend(cards[1], barcode(2, 1));
  shiftDueDate(barcode(2, 1), -3);
  await lend(cards[2], barcode(10, 1));
  const open = await api(staff, 'GET', `/loan-items/open?barcode=${barcode(10, 1)}`);
  await api(staff, 'POST', '/returns', {
    items: [{ loanItemId: open.item.id, condition: 'DAMAGED' }],
  });
  // Đến hạn sau 2 ngày: tác vụ 07:00 hôm nay hoặc lần chạy kế sẽ nhắc nếu còn đúng mốc.
  shiftDueDate(barcode(6, 1), 2);

  console.log(`Đã tạo ${BOOKS.length} đầu sách, ${READERS.length} độc giả.`);
  console.log(`Thẻ docgia01: ${me.reader.cardNumber}. Thẻ demo: ${cards.join(', ')}.`);
}

main().catch((error) => {
  console.error(`Lỗi: ${error.message}`);
  process.exitCode = 1;
});
