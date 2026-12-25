# Test case và kết quả chạy

Mỗi sprint thêm test case của các FR trong sprint. Kế hoạch và cách đặt mã ở [test-plan.md](test-plan.md). Chỉ ghi "Đạt" khi đã chạy thật.

## 1. Sprint 1 (FR-01 đến FR-07)

Chạy ngày 2026-12-23, trên `develop` sau khi merge PR 11.

| Cách kiểm | Ký hiệu | Kết quả |
|---|---|---|
| Test tự động backend: `./mvnw clean verify`, PostgreSQL thật qua Testcontainers | Tự động | 130 test đạt, 0 lỗi, 0 bỏ qua; phủ dòng lớp service 98,9% |
| Test tự động frontend: `npm test` | Tự động FE | 71 test đạt |
| Script gọi API trên hệ thống chạy bằng Docker Compose, cơ sở dữ liệu trống, token Keycloak thật | Hệ thống | 25 mục đạt |
| Chrome và Edge thật (Playwright), trên cùng hệ thống | Trình duyệt | 70 mục đạt trên hai trình duyệt |

### FR-01, FR-02 Đăng nhập, đăng ký

Hai FR này không có ticket `[QA]` riêng.

| Nội dung | Cách kiểm | Kết quả |
|---|---|---|
| Đăng nhập PKCE rồi quay lại đúng trang đang mở | Trình duyệt | Đạt |
| Để yên hơn 5 phút, token tự làm mới, không phải đăng nhập lại | Trình duyệt | Đạt |
| Tải lại trang vẫn giữ phiên; `localStorage`, `sessionStorage` trống | Trình duyệt | Đạt |
| Đăng xuất rồi mở trang cần đăng nhập thì phải nhập lại mật khẩu | Trình duyệt | Đạt |
| Sai mật khẩu 5 lần thì bị khóa tạm, thông báo tiếng Việt | Hệ thống | Đạt |
| Đăng ký, xác minh email, có vai trò `READER`; email trùng và mật khẩu không khớp báo rõ | Hệ thống | Đạt |
| Quên mật khẩu qua email; mật khẩu cũ không dùng được nữa | Hệ thống | Đạt |

### FR-03 Hồ sơ độc giả (CQ2-31)

| Mã | Nội dung | Cách kiểm | Kết quả |
|---|---|---|---|
| TC-03-01 | `GET /api/me`: khách 401; ba vai trò 200, đúng mã quyền | Tự động, Hệ thống | Đạt |
| TC-03-02 | `READER` mới có đúng một hồ sơ, kể cả khi gọi đồng thời | Tự động, Hệ thống (8 lần gọi cùng lúc) | Đạt |
| TC-03-03 | Hồ sơ lập sẵn, email đã xác minh: gắn vào hồ sơ đó | Tự động | Đạt |
| TC-03-04 | Email chưa xác minh: không gắn | Tự động | Đạt |
| TC-03-05 | Email thuộc hồ sơ của tài khoản khác: không tạo, trả `EMAIL_IN_USE` | Tự động | Đạt |

### FR-04 Phân quyền API (CQ2-34)

| Mã | Nội dung | Cách kiểm | Kết quả |
|---|---|---|---|
| TC-04-01 | Mỗi API đã có × khách, `ADMIN`, `LIBRARIAN`, `READER` đúng ma trận | Tự động, Hệ thống | Đạt |
| TC-04-02 | Token hết hạn, sai chữ ký, sai issuer: 401 | Tự động | Đạt |
| TC-04-03 | Hai vai trò: được phép nếu một vai trò được phép | Tự động | Đạt |
| TC-04-04 | Đường dẫn không khai báo, không có token: 401 | Tự động | Đạt |
| TC-04-05 | Dữ liệu quyền khởi tạo khớp FSD mục 3 | Tự động | Đạt |

### FR-05 Menu và chặn trang (CQ2-37)

| Mã | Nội dung | Cách kiểm | Kết quả |
|---|---|---|---|
| TC-05-01 | Menu của khách và ba vai trò, chỉ gồm màn hình đã có | Tự động FE, Trình duyệt | Đạt |
| TC-05-02 | Thiếu quyền: 403; khách: trang đăng nhập; đường dẫn lạ: 404 | Tự động FE, Trình duyệt | Đạt |
| TC-05-03 | Vai trò mới chưa có quyền: chỉ thấy mục công khai và "Tài khoản và thông báo" | Kiểm tay, tài khoản tạm chỉ có vai trò mới | Đạt |
| TC-05-04 | 1440 px và 375 px: trang không tràn ngang | Trình duyệt | Đạt |

### FR-06 Vai trò (CQ2-40)

| Mã | Nội dung | Cách kiểm | Kết quả |
|---|---|---|---|
| TC-06-01 | Bốn API theo ma trận; người chỉ có `USER_MANAGE` xem được, không ghi được | Tự động, Hệ thống (ba vai trò và khách) | Đạt |
| TC-06-02 | Tên sai mẫu 400, trùng 409, xóa vai trò hệ thống 400 | Tự động, Hệ thống | Đạt |
| TC-06-03 | Vai trò mới không có quyền nào | Tự động, Hệ thống | Đạt |
| TC-06-04 | Xóa rồi tạo lại cùng tên: không còn quyền cũ | Tự động, Hệ thống | Đạt |
| TC-06-05 | Keycloak ngừng phản hồi khi xóa: 502 sau 5 giây, quyền giữ nguyên | Tự động, Hệ thống | Đạt |

### FR-07 Ma trận quyền (CQ2-6)

| Mã | Nội dung | Cách kiểm | Kết quả |
|---|---|---|---|
| TC-07-01 | Ba API: khách 401, `LIBRARIAN` và `READER` 403, `ADMIN` được phép | Tự động, Hệ thống | Đạt |
| TC-07-02 | Vai trò được cấp một quyền: gọi được đúng API của quyền đó | Tự động; Kiểm tay với vai trò mới | Đạt |
| TC-07-03 | Thu hồi quyền: lần gọi kế tiếp trả 403 với cùng token | Tự động, Hệ thống | Đạt |
| TC-07-04 | Bỏ `ROLE_MANAGE` khỏi `ADMIN`: 400, quyền không đổi | Tự động, Hệ thống; giao diện chặn nút "Lưu" | Đạt |
| TC-07-05 | Mã quyền lạ 400, vai trò lạ 404, quyền cũ giữ nguyên | Tự động, Hệ thống | Đạt |
| TC-07-06 | Lưu thành công có đúng một dòng `PERMISSION_CHANGE`; lưu lỗi không có | Tự động, Hệ thống | Đạt |
| TC-07-07 | Đổi quyền trên giao diện, tải lại trang vẫn đúng; menu của vai trò bị đổi cập nhật theo | Kiểm tay | Đạt |

### Lỗi tìm thấy

Các lỗi tìm thấy khi review và kiểm thử đã sửa trước khi merge, không còn lỗi mở nên không tạo ticket Bug.

### Chưa kiểm chứng

- Mất mạng giữa phiên: chỉ có test tự động, chưa ngắt mạng thật.
- Điện thoại thật; mới giả lập chiều rộng 375 px.

## 2. Sprint 2 (FR-08 đến FR-16, FR-18 đến FR-21)

Chạy ngày 2026-12-25, trên bản ghép của PR 19, 20, 21, 22.

| Cách kiểm | Ký hiệu | Kết quả |
|---|---|---|
| Test tự động backend: `./mvnw -B verify`, PostgreSQL thật qua Testcontainers | Tự động | 545 test đạt, 0 lỗi, 0 bỏ qua |
| Test tự động frontend: `npx vitest run` | Tự động FE | 209 test đạt |
| Script gọi API trên hệ thống chạy bằng Docker Compose, token và Admin API của Keycloak thật | Hệ thống | Đạt hết |
| Trình duyệt nhân Chromium, 1440 px và 375 px, tài khoản `thuthu01`, `admin01` | Trình duyệt | Đạt |

### FR-08, FR-09 Người dùng (CQ2-65)

| Mã | Nội dung | Cách kiểm | Kết quả |
|---|---|---|---|
| TC-08-01 | API của FR-08 theo ma trận quyền; SCR-15 theo vai trò | Tự động, Tự động FE; Hệ thống (`GET`); Trình duyệt (`LIBRARIAN` nhận 403) | Đạt |
| TC-08-02 | Chỉ có `USER_MANAGE` mà tạo tài khoản `ADMIN`: 403, không tạo gì | Tự động | Đạt |
| TC-09-01 | Ba API của FR-09 theo ma trận quyền | Tự động | Đạt |
| TC-09-02 | Chỉ có `USER_MANAGE` mà gán vai trò `ADMIN`: 403 | Tự động, Hệ thống | Đạt |
| TC-09-03 | Tự khóa mình 400; Admin tự bỏ `ADMIN` 400 | Tự động; Hệ thống (tự khóa) | Đạt |
| TC-09-04 | Khóa tài khoản đang đăng nhập: không làm mới token được | Hệ thống | Đạt |
| TC-09-05 | Đổi vai trò rồi làm mới token: quyền mới có hiệu lực | Hệ thống | Đạt |
| TC-09-06 | Chỉ có `USER_MANAGE` mà sửa, khóa, đặt lại mật khẩu của `ADMIN`: 403, tài khoản không đổi | Tự động, Hệ thống | Đạt |
| TC-09-07 | Khóa và sửa cùng lúc trên một người: giữ cả hai thay đổi | Tự động, Hệ thống | Đạt |
| TC-09-08 | Tìm bằng nhiều từ, đảo thứ tự; lọc `READER` có người tự đăng ký | Tự động, Hệ thống | Đạt |

### FR-10 Nhật ký (CQ2-68)

| Mã | Nội dung | Cách kiểm | Kết quả |
|---|---|---|---|
| TC-10-01 | `GET /api/audit-logs` và SCR-18 theo ma trận quyền | Tự động, Tự động FE; Hệ thống (`LIBRARIAN` 403) | Đạt |
| TC-10-02 | Mỗi hành động sinh đúng một dòng, đúng người làm và địa chỉ IP | Tự động | Đạt |
| TC-10-03 | Nghiệp vụ lỗi, hủy giao dịch: không có dòng nào | Tự động | Đạt |
| TC-10-04 | Đăng nhập đúng và sai có dòng sau khoảng một phút; chạy lại không trùng | Tự động, Hệ thống (87 sự kiện, 0 trùng) | Đạt |
| TC-10-05 | Lọc khoảng ngày tính cả hai đầu theo giờ Việt Nam | Tự động | Đạt |
| TC-10-06 | Tải lại trang không thêm dòng "Đăng nhập"; đăng nhập lại thì có dòng mới (CQ2-212) | Tự động, Hệ thống (7 sự kiện, 4 lần đăng nhập, 4 dòng) | Đạt |

### FR-11 đến FR-14, FR-18, FR-19 Sách và danh mục (CQ2-73)

| Mã | Nội dung | Cách kiểm | Kết quả |
|---|---|---|---|
| TC-12-01 | API ghi, bản sao, import, export theo ma trận quyền | Tự động; Hệ thống (export) | Đạt |
| TC-12-02 | API đọc công khai gọi được khi không có token | Tự động, Hệ thống | Đạt |
| TC-12-03 | Vai trò chỉ có `BOOK_VIEW`: xem được, không thấy nút ghi, nút Excel | Tự động FE | Đạt |
| TC-12-04 | `READER` không thấy menu "Quản lý sách" | Tự động FE | Đạt |
| TC-12-05 | Giá bằng 0, âm hoặc trống bị từ chối | Tự động, Tự động FE | Đạt |
| TC-18-01 | Import: file mẫu đọc được, file hỏng 400, file nén cao 400, 5.000 dòng nhập được | Tự động; Hệ thống (file mẫu, file hỏng) | Đạt |

### FR-15 Tra cứu, NFR-07

| Nội dung | Cách kiểm | Kết quả |
|---|---|---|
| Tìm không dấu, chữ "đ", tên có gạch dài, nháy cong, ba chấm | Tự động, Hệ thống | Đạt |
| 10.000 đầu sách, 30 lần gọi mỗi từ khóa, ít nhất 29 lần dưới 1 giây | Hệ thống, `backend/scripts/measure-search.ps1` | Đạt: 29/30, 30/30, 30/30; p95 11, 22, 94 ms; lần gọi đầu tiên 2,1 giây |

### FR-20, FR-21 Độc giả (CQ2-121)

| Mã | Nội dung | Cách kiểm | Kết quả |
|---|---|---|---|
| TC-20-01 | Hai API đọc và SCR-09 theo ma trận quyền; `READER` 403 | Tự động, Tự động FE; Hệ thống (danh sách) | Đạt |
| TC-21-01 | Bốn API ghi theo ma trận quyền; chỉ có `READER_VIEW` thì không thấy nút ghi | Tự động, Tự động FE | Đạt |
| TC-21-02 | Gia hạn thẻ còn hạn, đã hết hạn; 0 và 49 tháng bị từ chối | Tự động | Đạt |
| TC-21-03 | Hồ sơ lập trước, đăng ký sau với email đã xác minh: chỉ còn một hồ sơ | Tự động | Đạt |
| TC-21-04 | Trùng email 409; hạn thẻ ở quá khứ 400 | Tự động | Đạt |

### Chưa kiểm chứng

- Ghi độc giả, tải ảnh bìa và Excel bằng thao tác trên giao diện; mới gọi qua API hoặc test tự động.
- Keycloak trả lời quá 5 giây khi ghi người dùng: mới thử với Keycloak giả lập.
- Firefox, Safari và điện thoại thật; mới giả lập chiều rộng 375 px.

## 3. Sprint 3 (FR-23 đến FR-29, FR-32 đến FR-36)

Chạy ngày 2026-12-25, trên `develop` sau khi merge PR 50 và bản sửa `CQ2-213`.

| Cách kiểm | Ký hiệu | Kết quả |
|---|---|---|
| Test tự động backend: `./mvnw -B verify`, PostgreSQL thật qua Testcontainers | Tự động | 755 test đạt, 0 lỗi, 0 bỏ qua; phủ dòng lớp service 97,8% |
| Test tự động frontend: `npx vitest run` | Tự động FE | 297 test đạt |
| Script gọi API trên hệ thống chạy bằng Docker Compose, token Keycloak thật | Hệ thống | 62 mục đạt |
| Chrome thật (Playwright), 1440 px; thêm 375 px cho SCR-05, SCR-06 | Trình duyệt | Đạt, sau khi sửa `CQ2-213` |
| Thử đột biến bằng PIT, phần tính phạt | Đột biến | 24/24 đột biến bị phát hiện |

Chỉ `FineBehaviorTest` (tính phạt) dùng đúng các ngày của năm 2027 với đồng hồ cố định. Test mượn, gia hạn và script trên hệ thống thật dùng khoảng cách ngày tương đương so với hôm nay.

### FR-24, FR-25, FR-26 Quy định và lập phiếu mượn (CQ2-132)

| Mã | Nội dung | Cách kiểm | Kết quả |
|---|---|---|---|
| TC-24-01 | API quy định theo ma trận quyền; giá trị ngoài khoảng 400; đổi `loanDays` không đổi hạn trả của phiếu đã lập | Tự động, Tự động FE, Hệ thống, Trình duyệt (SCR-17) | Đạt |
| TC-25-01 | Độc giả vi phạm cả năm điều kiện: trả đủ năm lý do | Tự động, Hệ thống | Đạt |
| TC-26-01 | API và SCR-10 theo ma trận quyền | Tự động, Tự động FE, Hệ thống | Đạt |
| TC-26-02 | Sinh viên đang mượn 4: thêm 2 bị từ chối, thêm 1 được | Tự động, Hệ thống | Đạt |
| TC-26-03 | Hạn trả bằng ngày mượn cộng `loanDays` | Tự động (`loanDays` 21), Hệ thống (`loanDays` 14) | Đạt |
| TC-26-04 | Một mã vạch lỗi: không tạo phiếu, không bản sao nào đổi trạng thái; giao diện báo đúng dòng | Tự động, Hệ thống, Trình duyệt | Đạt |
| TC-26-05 | Hai người cùng mượn một bản sao: đúng một phiếu | Tự động, Hệ thống | Đạt |

### FR-28, FR-29 Trả sách và tính phạt (CQ2-139)

| Mã | Nội dung | Cách kiểm | Kết quả |
|---|---|---|---|
| TC-28-01 | Hai API và SCR-11 theo ma trận quyền | Tự động, Tự động FE, Hệ thống | Đạt |
| TC-29-01 | Trả đúng hạn: không có khoản phạt | Tự động, Hệ thống | Đạt |
| TC-29-02 | Hạn 2027-01-18, trả 2027-01-21: 15.000 | Tự động, Hệ thống | Đạt |
| TC-29-03 | Trễ 3 ngày và hỏng, giá 100.000: hai khoản 15.000 và 50.000 | Tự động, Hệ thống | Đạt |
| TC-29-04 | Hỏng, giá 75.001: 37.501. Mất đúng hạn, giá 100.000: 100.000 | Tự động, Hệ thống | Đạt |
| TC-29-05 | Trả lần hai bị từ chối, không có khoản phạt mới | Tự động, Hệ thống | Đạt |
| TC-29-06 | Trả nhiều cuốn có một cuốn lỗi: không cuốn nào được ghi | Tự động; Hệ thống (hai cuốn) | Đạt |
| TC-29-07 | Hai yêu cầu cùng trả một cuốn: chỉ một lần được ghi | Tự động, Hệ thống | Đạt |

Mượn, trả và gia hạn chạy đồng thời trên cùng độc giả và đầu sách, 15 vòng: không có lỗi 5xx, không khóa chéo (NFR-10, Hệ thống).

### FR-23, FR-32, FR-33 Dữ liệu riêng và gia hạn (CQ2-147)

| Mã | Nội dung | Cách kiểm | Kết quả |
|---|---|---|---|
| TC-23-01 | Gửi kèm loại, hạn, trạng thái thẻ, email: các trường đó không đổi | Tự động, Hệ thống | Đạt |
| TC-32-01 | API theo ma trận quyền; độc giả A chỉ thấy dữ liệu của A; tài khoản không có hồ sơ thấy danh sách rỗng | Tự động, Hệ thống, Trình duyệt | Đạt |
| TC-33-01 | Hạn mới bằng hạn cũ cộng `loanDays`; lần hai bị từ chối | Tự động, Hệ thống, Trình duyệt | Đạt |
| TC-33-02 | Đã quá hạn, đã trả, thẻ khóa, hết hạn, còn phạt: từ chối đúng lý do | Tự động, Hệ thống | Đạt |
| TC-33-03 | A gia hạn lượt mượn của B: 404, hạn của B không đổi | Tự động, Hệ thống | Đạt |

### FR-34, FR-35, FR-36 Thu tiền phạt và biên nhận (CQ2-154)

| Mã | Nội dung | Cách kiểm | Kết quả |
|---|---|---|---|
| TC-34-01 | Ba API và SCR-13 theo ma trận quyền; `READER` 403 | Tự động, Tự động FE, Hệ thống | Đạt |
| TC-35-01 | Thu một khoản hai lần: lần sau 409, thời điểm và người thu không đổi | Tự động, Hệ thống | Đạt |
| TC-35-02 | Hai yêu cầu đồng thời: chỉ một lần được ghi, một dòng nhật ký | Tự động, Hệ thống | Đạt |
| TC-35-03 | Còn nợ thì bị chặn mượn; thu xong khoản cuối thì mượn được | Hệ thống | Đạt |
| TC-36-01 | Biên nhận khoản chưa thu: 400 | Tự động, Hệ thống | Đạt |
| TC-36-02 | Mở PDF, xem dấu tiếng Việt và số tiền bằng mắt | Hệ thống, xem file tải về | Đạt |

### Test khóa hành vi và thử đột biến (CQ2-207)

- Tệp test: `backend/src/test/java/vn/library/loan/FineBehaviorTest.java`, khóa cách tính phạt khi trả sách (FR-29).
- Công cụ: PIT 1.31.1, `pitest-junit5-plugin` 1.2.3, bộ đột biến mặc định. Lệnh, chạy trong `backend/`: `./mvnw -B -Pmutation test-compile org.pitest:pitest-maven:mutationCoverage`. Báo cáo ở `target/pit-reports`.
- Lớp được thử: `LateFee`, `PriceFine`, `OverdueDays`, `ReturnService`, trừ năm hàm kiểm dữ liệu vào và báo lỗi (`ReturnApiTest` kiểm).

| Bản test | Đột biến | Bị phát hiện | Còn sót |
|---|---|---|---|
| Ban đầu | 24 | 12 | 12 |
| Sau khi bổ sung | 24 | 24 | 0 |

12 đột biến còn sót lần đầu đã có test bổ sung: tra cứu theo mã vạch (3), cộng tổng phạt trong nhật ký (1), trùng lượt và đã trả (2), khóa, ghi trả, ghi nhật ký (3), kết quả trả về (1), số ngày trễ của lượt đã trả và chưa trả (2).

PIT không tạo đột biến cho cách làm tròn nửa lên và phép nhân có kiểm tràn số. Hai chỗ này được giữ bằng ví dụ số: 37.501 và 15.000.

### Lỗi tìm thấy

- `CQ2-213`, nhẹ: ô quét mã vạch ở "Lập phiếu mượn" cao khoảng 280 px. Đã sửa, đo lại hai ô cùng cao 32 px.

### Chưa kiểm chứng

- Nhánh đặt trước của FR-26, FR-27, FR-29, FR-33: làm và kiểm ở Sprint 4 (`CQ2-157`, `CQ2-158`).
- Máy quét mã vạch thật: mới gõ bằng bàn phím do Playwright điều khiển.
- Firefox, Safari và điện thoại thật; mới giả lập chiều rộng 375 px.
- Xuất Excel phiếu mượn (FR-39) thuộc Sprint 4.

## 4. Sprint 4 và kiểm thử hệ thống

Chạy ngày 2026-12-25, trên `develop` sau khi merge PR 72; phần giao diện chạy lại sau khi sửa `CQ2-214`, `CQ2-215`.

| Cách kiểm | Ký hiệu | Kết quả |
|---|---|---|
| Test tự động backend: `./mvnw -B verify`, PostgreSQL thật qua Testcontainers | Tự động | 890 test đạt, 0 lỗi, 0 bỏ qua; phủ dòng lớp service 98,0% |
| Test tự động frontend: `npx vitest run` | Tự động FE | 354 test đạt |
| Script gọi API trên hệ thống chạy bằng Docker Compose từ bản clone sạch, token Keycloak thật | Hệ thống | Đạt |
| Test đầu cuối: `npm run e2e`, Chrome thật | Playwright | 3/3 luồng đạt |
| Chrome thật do script điều khiển, 1440 px và 375 px, có xem ảnh chụp | Trình duyệt | Đạt, sau khi sửa `CQ2-214` |

Tác vụ hằng đêm được chạy theo lịch thật, đổi giờ chạy thành mỗi 20 giây cho bản kiểm thử.

### FR-30, FR-31 Đặt trước và hàng đợi (CQ2-142)

| Mã | Nội dung | Cách kiểm | Kết quả |
|---|---|---|---|
| TC-30-01 | Bốn API theo ma trận quyền; hủy đặt trước của người khác 404 | Tự động, Hệ thống | Đạt |
| TC-30-02 | Còn bản sẵn sàng, đang mượn, đã đặt: từ chối đúng lý do | Tự động, Hệ thống | Đạt |
| TC-30-03 | Thẻ khóa, hết hạn, còn phạt, giữ sách quá hạn: bị chặn; đạt số sách tối đa: vẫn đặt được | Tự động, Hệ thống | Đạt |
| TC-31-01 | A đặt trước B; trả tốt thì A sẵn sàng; A hủy thì B sẵn sàng | Tự động, Hệ thống | Đạt |
| TC-31-02 | Quá hạn giữ thì chuyển người kế; hết người chờ thì bản sao về sẵn sàng; chạy lại không đổi gì | Tự động, Hệ thống | Đạt |
| TC-31-03 | Thêm bản sao hoặc sửa về sẵn sàng khi có người chờ: người đầu hàng được giữ | Tự động, Hệ thống | Đạt |
| TC-31-04 | Thẻ mất hợp lệ sau khi đặt: vẫn giữ chỗ, không mượn được | Tự động, Hệ thống | Đạt |

### Hồi quy mượn, trả, gia hạn, phạt (CQ2-158)

| Mã | Nội dung | Cách kiểm | Kết quả |
|---|---|---|---|
| TC-26-06 | Người được giữ mượn đúng bản: được; người khác: bị từ chối | Tự động, Hệ thống | Đạt |
| TC-26-07 | Mượn bản khác cùng đầu sách: lượt đặt hoàn tất, bản đang giữ được nhả | Tự động (có người kế), Hệ thống (không còn ai chờ) | Đạt |
| TC-29-08 | Trả tốt có người chờ: giữ cho người đầu hàng; trả hỏng: không chuyển | Tự động, Hệ thống | Đạt |
| TC-33-04 | Gia hạn khi có người chờ: từ chối đúng lý do | Tự động, Hệ thống | Đạt |
| TC-27-01 | Danh sách đặt trước của thủ thư đúng thứ tự, trạng thái | Tự động, Hệ thống, Trình duyệt | Đạt |
| TC-12-06, TC-14-01 | Không xóa được sách, bản sao có lịch sử mượn hoặc đặt trước | Tự động, Hệ thống | Đạt |

Các test case Sprint 3 được chạy lại bằng bộ test tự động; trên hệ thống thật chỉ chạy lại vòng lập phiếu, trả, tính phạt, thu phạt và gia hạn.

### FR-37 đến FR-41 Báo cáo và thông báo (CQ2-191)

| Mã | Nội dung | Cách kiểm | Kết quả |
|---|---|---|---|
| TC-37-01 | Bốn API dashboard và SCR-14 theo ma trận quyền; số liệu khớp truy vấn thẳng vào CSDL | Tự động, Hệ thống, Trình duyệt | Đạt |
| TC-38-01 | Thiếu kỳ, kỳ ngược, 367 ngày: 400; 366 ngày: được; ba báo cáo xuất ra PDF và Excel | Tự động, Hệ thống, xem file tải về | Đạt |
| TC-39-01 | Có `REPORT_VIEW` mà thiếu `LOAN_CREATE`: 403 khi xuất phiếu mượn | Tự động, Hệ thống | Đạt |
| TC-40-01 | A không thấy, không đánh dấu được thông báo của B | Tự động, Hệ thống | Đạt |
| TC-41-01 | Tác vụ chạy nhiều lần trong ngày: mỗi lượt mượn một thông báo, một email | Tự động, Hệ thống (đọc hộp thư thử) | Đạt |

### Phân quyền mọi API và màn hình (CQ2-195)

- **API:** 81 API trong [ma trận quyền](../permission-matrix.md) khớp danh sách OpenAPI của hệ thống. Khách và ba vai trò: 324 lượt gọi, đúng cả.
- **Vai trò tự tạo:** lần lượt không có quyền nào rồi từng quyền trong 15 quyền, dùng cùng một token: 1.296 lượt gọi, đúng cả.
- **Màn hình:** SCR-02 đến SCR-18 với khách và ba vai trò trên Chrome: 68 lượt, đúng cả; không có lỗi JavaScript, không tràn ngang.

### Yêu cầu phi chức năng (CQ2-196)

| Mã | Cách kiểm và số đo | Kết quả |
|---|---|---|
| NFR-01 | Thiếu PKCE, luồng implicit, đổi mật khẩu lấy token trực tiếp: đều bị Keycloak từ chối; CSDL ứng dụng không có cột mật khẩu | Đạt |
| NFR-02 | Token sống 300 giây; API không đặt cookie phiên | Đạt |
| NFR-03 | Sai 4 lần chưa khóa, lần 5 bị khóa, mật khẩu đúng cũng bị từ chối; sau 75 giây vào lại được | Đạt |
| NFR-04 | Xem phần phân quyền ở trên | Đạt |
| NFR-05 | TC-23-01, TC-30-01, TC-32-01, TC-33-03, TC-40-01 | Đạt |
| NFR-06 | Quét file trong repo: chỉ có `.env.example` với giá trị phát triển | Đạt |
| NFR-07 | 10.039 đầu sách, 20.065 bản sao, 8 kiểu tra cứu, mỗi kiểu 30 lần: 30/30 dưới 1 giây; chậm nhất 483 ms | Đạt |
| NFR-08 | 1440 px: SCR-02 đến SCR-18; 375 px: SCR-02 đến SCR-06 | Đạt, sau khi sửa `CQ2-214` |
| NFR-09 | Trạng thái đang tải, rỗng, lỗi: test tự động frontend, chưa xem tay từng màn hình | Đạt |
| NFR-10 | 10 vòng đặt, trả, hủy đồng thời: không có lỗi 5xx, không kẹt bản sao; phần mượn, trả, phạt ở mục 3 | Đạt |
| NFR-11 | Dựng từ CSDL trống; nâng cấp từ CSDL của Sprint 3 | Đạt |
| NFR-12 | Phủ dòng lớp service 98,0%; lớp thấp nhất 92% | Đạt |
| NFR-13 | Clone sạch, CSDL trống, một lệnh: chạy được sau 1 phút 57 giây; máy đã có sẵn image nền trong Docker | Đạt |
| NFR-14 | Đăng nhập được ba tài khoản demo | Đạt |
| NFR-15 | Trang Swagger mở được; tài liệu có đủ 81 API | Đạt |

**Sao lưu và phục hồi:** làm đúng [hướng dẫn cài đặt](../huong-dan-cai-dat.md), xóa hết dữ liệu, cài mới rồi phục hồi. Nội dung hai database trùng từng dòng, đăng nhập được.

### Lỗi tìm thấy

- `CQ2-214`, nhẹ: khung chuông thông báo bị cắt mép trái ở 375 px. Đã sửa, đo lại ở 375, 768 và 1440 px.
- `CQ2-215`, nhẹ: lời chào ở Trang chủ không theo họ tên trong hồ sơ. Đã sửa, xem lại trên trình duyệt.

### Chưa kiểm chứng

- Máy hoàn toàn mới, chưa có image Docker nào.
- Firefox, Safari và điện thoại thật.
- Gửi email ra hộp thư thật: mới kiểm với hộp thư thử Mailpit.
- Màn hình với vai trò tự tạo trên trình duyệt: mới kiểm ở API và test tự động frontend.
