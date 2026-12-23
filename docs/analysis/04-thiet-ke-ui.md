# 04. Thiết kế giao diện

Mã BR, FR, UC, SCR lấy từ [00-ma-tran-truy-vet.md](00-ma-tran-truy-vet.md). Đây là đặc tả để dựng Figma và code frontend. Bản vẽ: [file Figma](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=0-1), trang "Màn hình"; component dùng chung và các trạng thái tải, rỗng, lỗi, 403, 404 ở [trang "Component"](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=10-2). Số liệu và tên trong bản vẽ là dữ liệu mẫu. Bản vẽ khác tài liệu thì theo tài liệu.

## 1. Nguyên tắc chung

- Toàn bộ chữ trên giao diện là tiếng Việt. Thông báo lỗi nêu rõ nguyên nhân.
- Dùng Ant Design. Không tự viết lại component đã có sẵn.
- Khung thiết kế: Desktop 1440 cho mọi màn hình; thêm Mobile 375 cho SCR-01 đến SCR-06. Dưới 992 px, menu trái chuyển thành ngăn kéo.
- Tên frame: "SCR-xx Tên / Desktop 1440" và "SCR-xx Tên / Mobile 375".
- Định dạng: ngày `dd/MM/yyyy`; tiền `30.000 đ`.
- Mỗi khối dữ liệu có đủ ba trạng thái:
  - Đang tải: skeleton, hoặc spinner trên bảng.
  - Rỗng: `Empty` kèm câu nói rõ đang trống cái gì.
  - Lỗi: `Alert` kèm nút "Thử lại".
- Chưa đăng nhập mà vào trang cần quyền: chuyển sang đăng nhập (SCR-01). Đã đăng nhập mà thiếu quyền, hoặc API trả 403: trang 403. Sai đường dẫn hoặc bản ghi không tồn tại: trang 404.
- Tương phản: chữ thường tối thiểu 4,5:1; chữ lớn, viền ô nhập và viền focus tối thiểu 3:1. Trạng thái luôn có chữ, không chỉ dựa vào màu.
- Bàn phím: mọi thao tác làm được bằng Tab, Enter, Esc; thấy rõ focus; nút chỉ có biểu tượng phải có `aria-label`.
- Quét mã vạch liên tiếp (SCR-10, SCR-11):
  - Máy quét được coi như bàn phím gõ mã rồi nhấn Enter.
  - Ô quét tự có focus khi mở trang.
  - Sau mỗi lần quét, thành công hay lỗi, ô được xóa trắng và giữ focus.
  - Mã trùng hoặc mã sai chỉ cảnh báo, không mở hộp thoại chặn thao tác.
- Hành động xóa, khóa, thu tiền phải xác nhận trước (`Popconfirm`).
- Ẩn nút theo quyền. Vô hiệu nút (kèm lý do nhìn thấy được) khi người dùng có quyền nhưng chưa đủ điều kiện.

## 2. Token đề xuất

Đây là đề xuất để dựng Figma, có thể chỉnh khi vẽ.

| Màu | Giá trị | Dùng cho |
|---|---|---|
| `color/primary` | `#0958D9` | Nút chính, link, viền focus |
| `color/success` | `#237804` | Còn sách, đã đóng, đủ điều kiện |
| `color/warning` | `#AD4E00` | Sắp đến hạn, cảnh báo |
| `color/error` | `#A8071A` | Quá hạn, chưa đóng, lỗi |
| `color/text` | `#1F1F1F` | Chữ chính |
| `color/text-secondary` | `#595959` | Chữ phụ |
| `color/surface` | `#FFFFFF` | Nền nội dung, header |
| `color/background` | `#F5F5F5` | Nền trang |
| `color/border` | `#D9D9D9` | Đường kẻ trang trí |
| `color/border-input` | `#8C8C8C` | Viền ô nhập |
| `color/sider` | `#001529` | Nền menu trái, chữ trắng |

| Chữ (font Inter) | Cỡ / dòng / đậm |
|---|---|
| `text/h1` | 30 / 38 / 600 |
| `text/h2` | 24 / 32 / 600 |
| `text/h3` | 20 / 28 / 600 |
| `text/body-lg` | 16 / 24 / 400 |
| `text/body` | 14 / 22 / 400 |
| `text/caption` | 12 / 20 / 400 |

- Khoảng cách: 4, 8, 12, 16, 24, 32, 48.
- Bo góc: 6 (nút, ô nhập), 8 (thẻ, hộp thoại).
- Chiều cao điều khiển: 32 trên desktop; vùng chạm tối thiểu 44 trên mobile.
- Menu trái rộng 200 (thu gọn 80); header cao 64; lề nội dung 24 (mobile 12).

## 3. Layout và menu

Layout gồm menu trái, header và vùng nội dung. Header có tên hệ thống, chuông (khi đã đăng nhập), nút "Đăng nhập" và "Đăng ký" hoặc "Đăng xuất".

Menu hiện theo **mã quyền**, không theo tên vai trò. Nhóm không còn mục con nào thì ẩn.

| Mục menu | Màn hình | Điều kiện hiện |
|---|---|---|
| Trang chủ | SCR-02 | Luôn hiện |
| Tra cứu sách | SCR-03 | Luôn hiện |
| Tài khoản và thông báo | SCR-05 | Đã đăng nhập |
| Sách của tôi | SCR-06 | `LOAN_VIEW_OWN` |
| Quản lý sách | SCR-07 | `BOOK_VIEW` |
| Danh mục | SCR-08 | `BOOK_MANAGE` |
| Độc giả | SCR-09 | `READER_VIEW` |
| Mượn trả > Lập phiếu mượn | SCR-10 | `LOAN_CREATE` |
| Mượn trả > Trả sách | SCR-11 | `LOAN_RETURN` |
| Mượn trả > Phiếu mượn và đặt trước | SCR-12 | `LOAN_CREATE` |
| Mượn trả > Thu tiền phạt | SCR-13 | `FINE_MANAGE` |
| Dashboard và báo cáo | SCR-14 | `REPORT_VIEW` |
| Quản trị > Người dùng | SCR-15 | `USER_MANAGE` |
| Quản trị > Vai trò và quyền | SCR-16 | `ROLE_MANAGE` |
| Quản trị > Quy định mượn | SCR-17 | `ROLE_MANAGE` |
| Quản trị > Nhật ký | SCR-18 | `AUDIT_VIEW` |

## 4. Component dùng chung

| Component | Nội dung |
|---|---|
| Layout | Menu trái hoặc ngăn kéo, header, vùng nội dung |
| Chuông thông báo | Số chưa đọc (tối đa 99+), 10 thông báo mới nhất, đánh dấu đã đọc từng mục hoặc tất cả, link "Xem tất cả" tới SCR-05 |
| Khối trạng thái | Đang tải, rỗng, lỗi |
| Trang 403, 404 | `Result` kèm nút "Về trang chủ" |
| Bảng phân trang | Phân trang phía server, cuộn ngang khi hẹp |
| Thanh lọc | Ô tìm, ô chọn; đổi bộ lọc thì về trang 1 |
| Thẻ sách | Ảnh bìa (có ảnh thay thế), tên, tác giả, "Còn n bản" hoặc "Hết sách" |
| Nhãn trạng thái | Bản sao, khoản phạt, đặt trước, thẻ độc giả |
| Nút xuất Excel | Có trạng thái đang xuất; xuất theo bộ lọc hiện tại |
| Form trong Drawer hoặc Modal | Lỗi hiện dưới từng trường; nút "Lưu" có trạng thái đang xử lý |

## 5. Màn hình

### SCR-01 Đăng nhập, đăng ký, quên mật khẩu (giao diện Keycloak)

- **Route:** trang của Keycloak, không có route trong React.
- **Quyền vào:** công khai.
- **UC:** UC-01, UC-02.
- **Bố cục:** thẻ form giữa trang, tên hệ thống ở trên; theme Keycloak dùng màu và chữ theo mục 2.
- **Trường:** đăng nhập (tên đăng nhập hoặc email, mật khẩu); đăng ký (tên đăng nhập, họ, tên, email, mật khẩu, nhập lại); quên mật khẩu (tên đăng nhập hoặc email). Không có cột, bộ lọc.
- **Hành động:** "Đăng nhập", "Đăng ký", "Quên mật khẩu?", "Gửi email", "Đăng xuất" (ở header); không cần mã quyền.
- **Trạng thái và lỗi:** sai tài khoản hoặc mật khẩu; tài khoản bị khóa; email đã được dùng; mật khẩu nhập lại không khớp; đã gửi email đặt lại mật khẩu; cần xác minh email trước khi vào hệ thống. Không kết nối được Keycloak thì header hiện cảnh báo.
- **Figma:** [Desktop](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=11-2), [Mobile](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=12-517), [Đăng ký](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=15-1501), [Xác minh email](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=15-1533), [Quên mật khẩu](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=15-1538)

### SCR-02 Trang chủ

- **Route:** `/`.
- **Quyền vào:** công khai.
- **UC:** UC-11.
- **Bố cục:** lời chào, ô tìm lớn, khối "Gợi ý cho bạn", khối "Sách mới". Mobile: thẻ sách 2 cột.
- **Trường:** ô tìm (tên sách, tác giả, ISBN); thẻ sách; 8 cuốn mỗi khối.
- **Hành động:** "Tìm sách" sang SCR-03 kèm từ khóa; bấm thẻ sang SCR-04; không cần mã quyền.
- **Trạng thái và lỗi:** "Gợi ý cho bạn" chỉ hiện khi đã đăng nhập, lỗi hoặc rỗng thì ẩn. "Chưa có sách nào trong thư viện"; "Không tải được danh sách sách mới".
- **Figma:** [Desktop](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=11-23), [Mobile](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=12-537)

### SCR-03 Tra cứu sách

- **Route:** `/tra-cuu`; bộ lọc và số trang nằm trên URL.
- **Quyền vào:** công khai.
- **UC:** UC-09.
- **Bố cục:** thanh lọc, lưới thẻ sách, phân trang (12 cuốn/trang). Mobile: bộ lọc xếp dọc, thu gọn được; lưới 2 cột.
- **Bộ lọc:** từ khóa, thể loại, tác giả, nhà xuất bản, từ năm, đến năm, "Chỉ còn sách". Sắp xếp: tên, năm xuất bản, mới thêm.
- **Hành động:** tìm, lọc, sắp xếp, mở SCR-04; không cần mã quyền.
- **Trạng thái và lỗi:** "Không tìm thấy sách phù hợp"; "Không tải được danh sách sách"; dòng "Tổng n đầu sách".
- **Figma:** [Desktop](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=11-146), [Mobile](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=12-692)

### SCR-04 Chi tiết sách

- **Route:** `/sach/:id`.
- **Quyền vào:** công khai.
- **UC:** UC-10, UC-21.
- **Bố cục:** ảnh bìa bên trái, thông tin bên phải; mô tả; "Sách tương tự". Mobile: xếp dọc.
- **Trường:** tên, tác giả, thể loại, nhà xuất bản, năm, ISBN, giá, tình trạng, "n/m bản sẵn sàng", mô tả.
- **Hành động:**
  - "Quay lại": công khai.
  - "Đặt trước": cần `RESERVATION_OWN`, chỉ hiện khi không còn bản sẵn sàng. Đặt xong đổi thành "Đã đặt trước".
  - Theo CH-02, CH-05: thẻ bị khóa, hết hạn, còn phạt chưa đóng hoặc đang giữ sách quá hạn thì nút bị vô hiệu, lý do ghi ngay dưới nút.
- **Trạng thái và lỗi:** lý do vô hiệu: "Thẻ của bạn đã bị khóa", "Thẻ của bạn đã hết hạn", "Bạn còn khoản phạt chưa đóng", "Bạn đang giữ sách quá hạn". Lỗi khác: đã đặt trước sách này; đang mượn sách này; "Không đặt trước được sách". Id sai: 404. Lỗi sách tương tự thì ẩn khối đó.
- **Figma:** [Desktop](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=11-331), [Mobile](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=12-857)

### SCR-05 Tài khoản và thông báo

- **Route:** `/tai-khoan`.
- **Quyền vào:** đăng nhập.
- **UC:** UC-03, UC-18, UC-27, UC-28.
- **Bố cục:** hai tab "Hồ sơ" và "Thông báo".
- **Trường:** tab Hồ sơ: mã thẻ, loại độc giả, hạn thẻ, trạng thái thẻ, email, vai trò (chỉ đọc); họ tên, số điện thoại (sửa được). Tab Thông báo: biểu tượng loại, tiêu đề, nội dung, thời gian, đã đọc hay chưa; phân trang. Loại: sắp đến hạn, quá hạn, sách đặt trước đã sẵn sàng, hệ thống.
- **Hành động:** "Lưu hồ sơ", đánh dấu đã đọc, "Đánh dấu tất cả đã đọc": chỉ cần đăng nhập.
- **Trạng thái và lỗi:** "Vui lòng nhập họ tên"; "Số điện thoại không hợp lệ"; "Đã cập nhật hồ sơ"; cảnh báo khi chưa có số điện thoại; "Tài khoản của bạn không có hồ sơ độc giả" (ẩn form thẻ); "Email này đã gắn với hồ sơ khác, vui lòng liên hệ thủ thư" (CH-07); "Chưa có thông báo".
- **Figma:** [Desktop](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=11-440), [Mobile](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=12-946), [Tab Thông báo](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=15-1550)

### SCR-06 Sách của tôi: đang mượn, lịch sử, đặt trước, phạt

- **Route:** `/sach-cua-toi`.
- **Quyền vào:** `LOAN_VIEW_OWN`.
- **UC:** UC-21, UC-22, UC-23.
- **Bố cục:** bốn tab "Đang mượn", "Lịch sử", "Đặt trước", "Phạt". Mobile: mỗi dòng thành một thẻ.
- **Cột:**
  - Đang mượn: bìa, tên sách, mã bản sao, ngày mượn, hạn trả, tình trạng ("Còn n ngày" hoặc "Quá hạn n ngày"), số lần gia hạn.
  - Lịch sử: bìa, tên sách, mã bản sao, ngày mượn, ngày trả, hạn trả.
  - Đặt trước: sách, vị trí hàng đợi, trạng thái (đang chờ, sẵn sàng kèm hạn nhận, đã nhận, đã hủy, hết hạn), ngày đặt. Tab này chỉ hiện khi có `RESERVATION_OWN`.
  - Phạt: lý do, sách, số tiền, trạng thái, ngày phát sinh; trên bảng có "Tổng tiền phạt chưa đóng".
- **Hành động:**
  - "Gia hạn" (có xác nhận): cần `LOAN_RENEW_OWN`. Vô hiệu kèm lý do khi: sách quá hạn, hết số lần gia hạn, có người đang đặt trước, hoặc theo CH-03 (thẻ khóa, hết hạn, còn phạt chưa đóng).
  - "Hủy" đặt trước đang chờ hoặc sẵn sàng (có xác nhận): cần `RESERVATION_OWN`.
- **Trạng thái và lỗi:** "Đã gia hạn, hạn trả mới dd/MM/yyyy"; "Đã hủy đặt trước"; lỗi gia hạn hiện đúng lý do server trả về. Rỗng: "Bạn chưa mượn cuốn sách nào", "Chưa có lịch sử mượn", "Bạn chưa đặt trước cuốn sách nào", "Bạn không có khoản phạt nào".
- **Figma:** [Desktop](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=11-511), [Mobile](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=12-1007), [Tab Lịch sử](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=15-1614), [Tab Đặt trước](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=15-1662), [Tab Phạt](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=15-1713)

### SCR-07 Quản lý sách và bản sao

- **Route:** `/quan-ly/sach`.
- **Quyền vào:** `BOOK_VIEW`.
- **UC:** UC-13, UC-14, UC-15, UC-16.
- **Bố cục:** thanh lọc và nút, bảng đầu sách; Drawer thêm/sửa; Drawer bản sao; Modal import.
- **Bộ lọc:** từ khóa, thể loại, tác giả, nhà xuất bản, từ năm, đến năm, "Chỉ còn sách".
- **Cột:** bìa, ISBN, tên sách, tác giả, thể loại, NXB, năm, còn/tổng, thao tác. Bản sao: mã vạch, vị trí kệ, trạng thái, thao tác.
- **Trường đầu sách:** ISBN, tên, tác giả (một hoặc nhiều), thể loại, NXB, năm, giá, mô tả, ảnh bìa (JPG/PNG, tối đa 2 MB). Bắt buộc trừ mô tả và ảnh. Theo CH-04, giá phải lớn hơn 0.
- **Trường bản sao:** mã vạch (chỉ khi thêm), vị trí kệ, trạng thái (sẵn sàng, đang mượn, đã đặt trước, hư hỏng, mất). Không đổi tay sang hoặc khỏi "đang mượn", "đã đặt trước".
- **Hành động:**
  - "Bản sao" (xem): `BOOK_VIEW`.
  - "Thêm sách", "Sửa", "Xóa" đầu sách; "Thêm bản sao", "Sửa", "Xóa" bản sao: `BOOK_MANAGE`.
  - "Import Excel", "Tải file mẫu", "Xuất Excel": `BOOK_IMPORT`.
- **Import:** file `.xlsx` tối đa 5 MB; tùy chọn "Bỏ qua dòng lỗi"; kết quả gồm số dòng đã nhập, số dòng bỏ qua, bảng lỗi (dòng, lỗi). Giá trống hoặc không lớn hơn 0 là lỗi dòng (CH-04).
- **Trạng thái và lỗi:** "ISBN đã tồn tại"; "Mã vạch đã tồn tại"; "Giá sách phải lớn hơn 0"; không xóa được sách hoặc bản sao đang mượn hoặc có lịch sử; lưu được sách nhưng tải ảnh lỗi; "Chưa nhập dòng nào, sửa file rồi thử lại"; "Không có sách phù hợp".
- **Figma:** [Desktop](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=12-1110), [Drawer đầu sách](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=15-1752), [Drawer bản sao](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=15-1805), [Modal import](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=15-1878)

### SCR-08 Danh mục: thể loại, tác giả, nhà xuất bản

- **Route:** `/quan-ly/danh-muc`.
- **Quyền vào:** `BOOK_MANAGE`.
- **UC:** UC-12.
- **Bố cục:** ba tab, mỗi tab một bảng và Modal thêm/sửa.
- **Cột và trường:** tên (bắt buộc, tối đa 255), mô tả (tối đa 1000), thao tác. Không có bộ lọc.
- **Hành động:** "Thêm", "Sửa", "Xóa": `BOOK_MANAGE`.
- **Trạng thái và lỗi:** tên đã tồn tại; "Không xóa được: đang được sách sử dụng"; bảng rỗng theo từng loại.
- **Figma:** [Desktop](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=12-1339), [Modal thể loại](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=15-1911)

### SCR-09 Quản lý độc giả

- **Route:** `/quan-ly/doc-gia`.
- **Quyền vào:** `READER_VIEW`.
- **UC:** UC-17.
- **Bố cục:** thanh lọc, bảng, Modal thêm/sửa/gia hạn thẻ, Drawer chi tiết.
- **Bộ lọc:** từ khóa (mã thẻ, họ tên, email), loại (sinh viên, giảng viên), trạng thái (đang hoạt động, đã khóa).
- **Cột:** mã thẻ, họ tên, email, SĐT, loại, hạn thẻ (đánh dấu "hết hạn"), trạng thái, số sách đang mượn, số khoản phạt chưa đóng, thao tác.
- **Trường:** họ tên, email, số điện thoại, loại, hạn thẻ; mã thẻ tự sinh. Gia hạn thẻ: số tháng từ 1 đến 48.
- **Hành động:** xem chi tiết và "Xuất Excel": `READER_VIEW`. "Thêm độc giả", "Sửa", "Gia hạn", "Khóa"/"Mở khóa": `READER_MANAGE`.
- **Trạng thái và lỗi:** "Email đã được sử dụng"; "Email không hợp lệ"; số tháng ngoài khoảng; "Không có độc giả phù hợp".
- **Figma:** [Desktop](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=12-1455), [Modal độc giả](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=15-1927), [Modal gia hạn thẻ](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=15-1959)

### SCR-10 Lập phiếu mượn

- **Route:** `/muon-tra/muon`.
- **Quyền vào:** `LOAN_CREATE`.
- **UC:** UC-19.
- **Bố cục:** bước 1 độc giả, bước 2 sách; bước 2 chỉ hiện khi đủ điều kiện; xong thì hiện kết quả.
- **Trường:** mã thẻ; thông tin độc giả (họ tên, mã thẻ, loại, hạn thẻ, đang mượn/tối đa, khoản phạt chưa đóng, điều kiện mượn); mã vạch bản sao.
- **Cột:** STT, mã vạch, thao tác. Kết quả: tên sách, mã bản sao, hạn trả.
- **Hành động:** "Kiểm tra", quét thêm, "Xóa" dòng, "Lập phiếu", "Làm lại", "Phiếu mới": `LOAN_CREATE`. Tab đi theo thứ tự mã thẻ, mã vạch, "Lập phiếu". Sau "Kiểm tra" đạt, focus chuyển sang ô mã vạch; "Phiếu mới" đưa focus về ô mã thẻ.
- **Trạng thái và lỗi:** không tìm thấy thẻ; lý do không đủ điều kiện (thẻ khóa, hết hạn, đạt số sách tối đa, còn phạt, đang giữ sách quá hạn); mã đã có trong danh sách; vượt số cuốn còn được mượn; bản sao không sẵn sàng hoặc đang giữ cho người khác; "Không lập được phiếu mượn".
- **Figma:** [Desktop](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=12-1671), [Lập phiếu xong](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=15-1972)

### SCR-11 Trả sách

- **Route:** `/muon-tra/tra`.
- **Quyền vào:** `LOAN_RETURN`.
- **UC:** UC-20.
- **Bố cục:** ô quét, bảng danh sách trả, tổng phạt dự kiến, nút xác nhận; xong thì hiện sách đã trả và khoản phạt.
- **Cột:** sách, mã bản sao, độc giả, hạn trả, số ngày trễ, phạt dự kiến, tình trạng (bình thường, hư hỏng, mất), xóa dòng.
- **Kết quả:** tên sách, mã bản sao, ngày trả, tình trạng; khoản phạt: lý do, sách, số tiền, tổng.
- **Hành động:** quét, chọn tình trạng, xóa dòng, "Xác nhận trả", "Phiếu trả mới": `LOAN_RETURN`. Link "Đi tới thu tiền phạt": chỉ hiện khi có `FINE_MANAGE`.
- **Trạng thái và lỗi:** không có lượt mượn đang mở cho mã vạch; mã đã có trong danh sách; "Không xác nhận trả sách được"; "Không phát sinh khoản phạt nào"; ghi chú phạt hư hỏng/mất được tính khi xác nhận.
- **Figma:** [Desktop](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=12-1778), [Trả sách xong](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=15-1999)

### SCR-12 Phiếu mượn và đặt trước

- **Route:** `/muon-tra/phieu`.
- **Quyền vào:** `LOAN_CREATE`.
- **UC:** UC-29, UC-30.
- **Bố cục:** hai tab "Phiếu mượn" và "Đặt trước"; dòng phiếu mở rộng được.
- **Bộ lọc:** phiếu: độc giả, trạng thái (đang mượn, đã trả), "Chỉ phiếu quá hạn". Đặt trước: trạng thái (đang chờ, sẵn sàng, đã nhận, đã hủy, hết hạn).
- **Cột:** phiếu: mã phiếu, độc giả, số sách, ngày lập, người lập. Chi tiết: tên sách, mã bản sao, hạn trả, trạng thái, tình trạng sách. Đặt trước: sách, độc giả, vị trí hàng đợi, trạng thái kèm hạn giữ, ngày đặt.
- **Hành động:** xem, lọc: `LOAN_CREATE`. "Xuất Excel" phiếu mượn: `LOAN_CREATE` (CH-01), xuất theo bộ lọc.
- **Trạng thái và lỗi:** "Không có phiếu mượn nào"; "Không có lượt đặt trước nào"; "Không tải được danh sách". Đặt trước quá hạn giữ tự chuyển "Hết hạn" (UC-30), không có nút thao tác tay.
- **Figma:** [Desktop](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=12-1892), [Tab Đặt trước](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=15-2058)

### SCR-13 Thu tiền phạt

- **Route:** `/muon-tra/phat`.
- **Quyền vào:** `FINE_MANAGE`.
- **UC:** UC-24.
- **Bố cục:** thanh lọc, bảng phân trang.
- **Bộ lọc:** trạng thái (chưa đóng, đã đóng), độc giả (tìm theo tên, mã thẻ, email).
- **Cột:** mã, độc giả, sách, lý do (trả trễ, hư hỏng, làm mất), số tiền, trạng thái, ngày phát sinh, ngày thu, thao tác.
- **Hành động:** "Thu tiền" (xác nhận kèm số tiền và tên độc giả) cho khoản chưa đóng; "Biên nhận" (PDF) cho khoản đã đóng: `FINE_MANAGE`.
- **Trạng thái và lỗi:** "Đã thu n đ"; khoản này đã được thu; không tải được biên nhận; "Không có khoản phạt nào".
- **Figma:** [Desktop](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=12-2095)

### SCR-14 Dashboard và báo cáo

- **Route:** `/bao-cao`.
- **Quyền vào:** `REPORT_VIEW`.
- **UC:** UC-25, UC-26.
- **Bố cục:** hai tab "Tổng quan" và "Xuất báo cáo".
- **Trường:** 6 thẻ số (tổng đầu sách, tổng bản sao, đang mượn, quá hạn, độc giả hoạt động, tiền phạt chưa thu); biểu đồ lượt mượn 12 tháng, tỷ lệ theo thể loại, top 10 sách. Báo cáo: mượn trả theo kỳ, quá hạn hiện tại (không chọn kỳ), tiền phạt theo kỳ.
- **Hành động:** chọn kỳ, xuất "PDF", "Excel": `REPORT_VIEW`.
- **Trạng thái và lỗi:** mỗi khối tải và báo lỗi riêng; "Chưa có dữ liệu"; "Vui lòng chọn kỳ báo cáo"; "Kỳ báo cáo tối đa 366 ngày"; "Không xuất được báo cáo".
- **Figma:** [Desktop](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=12-2262), [Tab Xuất báo cáo](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=15-2120)

### SCR-15 Quản lý người dùng

- **Route:** `/quan-tri/nguoi-dung`.
- **Quyền vào:** `USER_MANAGE`.
- **UC:** UC-07.
- **Bố cục:** thanh lọc, bảng, Modal tạo/sửa/đổi vai trò.
- **Bộ lọc:** từ khóa (tên đăng nhập, email, họ tên), vai trò, trạng thái.
- **Cột:** tên đăng nhập, họ tên, email, vai trò, hoạt động (công tắc), ngày tạo, thao tác.
- **Trường:** tên đăng nhập, email, họ, tên, mật khẩu tạm (tối thiểu 8 ký tự), vai trò (ít nhất một).
- **Hành động:** "Tạo người dùng", "Sửa", "Đổi vai trò", khóa/mở khóa, "Đặt lại mật khẩu" (gửi email): `USER_MANAGE`.
- **Trạng thái và lỗi:** tên đăng nhập hoặc email đã tồn tại; công tắc của chính mình bị vô hiệu ("Không thể tự khóa tài khoản của chính mình"); không tự bỏ được vai trò `ADMIN` của mình; không được gán vai trò có quyền mà mình không có (CH-08); không gửi được email; "Không có người dùng phù hợp".
- **Figma:** [Desktop](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=12-2453), [Modal tạo người dùng](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=15-2149)

### SCR-16 Vai trò và ma trận quyền

- **Route:** `/quan-tri/vai-tro`.
- **Quyền vào:** `ROLE_MANAGE`.
- **UC:** UC-04, UC-05.
- **Bố cục:** hai tab "Vai trò" và "Ma trận quyền".
- **Cột:** vai trò: tên (nhãn "Hệ thống"), mô tả, thao tác. Ma trận: hàng là quyền nhóm theo module, cột là vai trò, ô chọn; nút "Lưu" trên đầu từng cột; nhãn "Chưa lưu".
- **Trường:** tên vai trò (`^[A-Z][A-Z0-9_]{2,30}$`, không sửa được sau khi tạo), mô tả.
- **Hành động:** "Thêm vai trò", "Sửa mô tả", "Xóa" (vô hiệu với vai trò hệ thống), tích quyền, "Lưu": `ROLE_MANAGE`.
- **Trạng thái và lỗi:** tên đã tồn tại; không xóa được vai trò hệ thống; không được bỏ `ROLE_MANAGE` khỏi ADMIN (chặn nút "Lưu" và cảnh báo); "Đã lưu quyền của vai trò"; "Không lưu được phân quyền".
- **Figma:** [Desktop](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=12-2660), [Tab Vai trò](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=15-2184), [Modal vai trò](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=15-2256)

### SCR-17 Quy định mượn

- **Route:** `/quan-tri/quy-dinh-muon`.
- **Quyền vào:** `ROLE_MANAGE`.
- **UC:** UC-06.
- **Bố cục:** một form dọc.
- **Trường (mặc định):** số ngày mượn (14), số sách tối đa của sinh viên (5) và giảng viên (10), phạt mỗi ngày trễ (5.000 đ), tỷ lệ phạt hư hỏng (0,5), tỷ lệ phạt mất (1), số ngày giữ sách đặt trước (3), số lần gia hạn tối đa (1).
- **Hành động:** "Lưu quy định": `ROLE_MANAGE`.
- **Trạng thái và lỗi:** giá trị thiếu hoặc nhỏ hơn mức tối thiểu; "Đã lưu quy định mượn"; "Không tải được quy định mượn"; "Không lưu được quy định mượn".
- **Figma:** [Desktop](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=12-3102)

### SCR-18 Nhật ký hoạt động

- **Route:** `/quan-tri/nhat-ky`.
- **Quyền vào:** `AUDIT_VIEW`.
- **UC:** UC-08.
- **Bố cục:** thanh lọc, bảng chỉ đọc (20 dòng/trang).
- **Bộ lọc:** tên đăng nhập, hành động, khoảng ngày.
- **Cột:** thời gian, người dùng, hành động, đối tượng, mã đối tượng, chi tiết, địa chỉ IP.
- **Hành động:** lọc, phân trang: `AUDIT_VIEW`. Không có nút sửa, xóa.
- **Trạng thái và lỗi:** "Không có bản ghi nhật ký"; "Không tải được nhật ký hoạt động".
- **Figma:** [Desktop](https://www.figma.com/design/x7s8dfEacEzTZXKkZqi6AI/?node-id=12-3190)

## 6. Quyết định

- Bộ lọc độc giả ở SCR-12, SCR-13 là ô từ khóa (tên, mã thẻ, email) do chính API phiếu mượn, khoản phạt xử lý. Không cần thêm `READER_VIEW`.
- API trả sẵn "được phép hay không" và lý do cho nút Đặt trước, Gia hạn (CH-02, CH-03, CH-05). Giao diện không tự tính lại.
- Bộ lọc hành động ở SCR-18 dùng đủ danh sách trong FR-10.
- Độc giả mặc định không có `BOOK_VIEW` nên không thấy menu "Quản lý sách" (CH-06).
- Route và token màu, chữ là đề xuất, chốt khi duyệt Figma.
