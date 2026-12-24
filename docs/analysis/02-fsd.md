# 02. Đặc tả chức năng (FSD)

Mô tả hệ thống phải làm gì, đủ chi tiết để code và viết test. Mã và liên kết BR, UC, SCR nằm ở [00-ma-tran-truy-vet.md](00-ma-tran-truy-vet.md). Luồng thao tác xem [03-use-case.md](03-use-case.md), giao diện xem [04-thiet-ke-ui.md](04-thiet-ke-ui.md).

## 1. Thuật ngữ

| Thuật ngữ | Tên trong code | Ý nghĩa |
|---|---|---|
| Đầu sách | `Book` | Thông tin chung của một tựa sách |
| Bản sao | `BookCopy` | Một cuốn vật lý, có mã vạch riêng |
| Độc giả | `Reader` | Người có thẻ thư viện, loại `STUDENT` hoặc `LECTURER` |
| Phiếu mượn | `Loan` | Một lần mượn, gồm một hoặc nhiều lượt mượn |
| Lượt mượn | `LoanItem` | Một bản sao trong một phiếu mượn, có hạn trả riêng |
| Đặt trước | `Reservation` | Yêu cầu giữ một đầu sách khi hết bản sẵn sàng |
| Khoản phạt | `Fine` | Số tiền độc giả phải trả cho một lượt mượn |
| Quy định mượn | `LoanRules` | Bộ 8 tham số Admin cấu hình |

## 2. Quy ước chung

- Vai trò lưu ở Keycloak, quyền lưu ở PostgreSQL. Quyền của một người là hợp quyền của các vai trò người đó có. Code chỉ kiểm tra mã quyền, không kiểm tra tên vai trò.
- "Công khai": không cần đăng nhập. "Đăng nhập": chỉ cần token hợp lệ.
- Mã lỗi: 400 dữ liệu sai hoặc vi phạm quy định, 401 chưa đăng nhập, 403 thiếu quyền, 404 không tìm thấy, 409 xung đột dữ liệu. Thông báo lỗi bằng tiếng Việt, nói rõ nguyên nhân.
- Tiền là số nguyên VND, phép nhân tỷ lệ làm tròn nửa lên. Ngày tính theo múi giờ Asia/Ho_Chi_Minh.
- Danh sách có phân trang, tối đa 100 dòng mỗi trang; yêu cầu lớn hơn thì cắt về 100.

## 3. Quyền

| Mã quyền | Cho phép | ADMIN | LIBRARIAN | READER |
|---|---|:-:|:-:|:-:|
| `BOOK_VIEW` | Xem màn hình quản lý sách, danh sách bản sao | ✓ | ✓ | |
| `BOOK_MANAGE` | Thêm, sửa, xóa sách, bản sao, danh mục | ✓ | ✓ | |
| `BOOK_IMPORT` | Import, export sách | ✓ | ✓ | |
| `READER_VIEW` | Xem, export độc giả | ✓ | ✓ | |
| `READER_MANAGE` | Thêm, sửa độc giả, gia hạn và khóa thẻ | ✓ | ✓ | |
| `LOAN_CREATE` | Lập, xem, export phiếu mượn; xem đặt trước | ✓ | ✓ | |
| `LOAN_RETURN` | Nhận trả sách | ✓ | ✓ | |
| `LOAN_VIEW_OWN` | Xem sách mượn và khoản phạt của mình | ✓ | | ✓ |
| `LOAN_RENEW_OWN` | Gia hạn sách của mình | ✓ | | ✓ |
| `RESERVATION_OWN` | Đặt trước và hủy đặt trước của mình | ✓ | | ✓ |
| `FINE_MANAGE` | Xem, thu phạt, in biên nhận | ✓ | ✓ | |
| `REPORT_VIEW` | Dashboard và báo cáo | ✓ | ✓ | |
| `USER_MANAGE` | Quản lý người dùng | ✓ | | |
| `ROLE_MANAGE` | Quản lý vai trò, ma trận quyền, quy định mượn | ✓ | | |
| `AUDIT_VIEW` | Xem nhật ký | ✓ | | |

Đây là dữ liệu khởi tạo; Admin đổi được ở SCR-16. `READER` không có `BOOK_VIEW` vì tra cứu sách là công khai (CH-06).

## 4. Trạng thái

| Đối tượng | Trạng thái | Chuyển trạng thái |
|---|---|---|
| Bản sao | `AVAILABLE`, `BORROWED`, `RESERVED`, `DAMAGED`, `LOST` | Mượn: sang `BORROWED`. Trả tốt: sang `RESERVED` nếu có người chờ, ngược lại `AVAILABLE`. Trả hỏng: `DAMAGED`. Mất: `LOST` |
| Đặt trước | `WAITING`, `READY`, `FULFILLED`, `CANCELLED`, `EXPIRED` | `WAITING` → `READY` khi có sách; `READY` → `FULFILLED` khi mượn, → `EXPIRED` khi quá hạn giữ. `WAITING` hoặc `READY` → `CANCELLED` khi độc giả hủy |
| Khoản phạt | `UNPAID`, `PAID` | Chỉ đi một chiều `UNPAID` → `PAID` |
| Thẻ độc giả | `ACTIVE`, `LOCKED` | Thủ thư khóa, mở khóa. Hết hạn thẻ xét theo ngày, không phải trạng thái |

## 5. Quy tắc dùng chung

**Thẻ hợp lệ** (dùng cho FR-25, FR-26, FR-30, FR-33): thẻ không bị khóa, chưa hết hạn, và độc giả không còn khoản phạt `UNPAID`. Quy tắc này viết một chỗ trong code và dùng lại (CH-02, CH-03).

**Đang giữ sách quá hạn** (dùng cho FR-25, FR-26, FR-30): có ít nhất một lượt mượn chưa trả đã qua hạn trả. Người này không được mượn thêm hay đặt trước cho đến khi trả sách (CH-05).

**Quy định mượn mặc định**

| Tham số | Mặc định | Giá trị hợp lệ |
|---|---|---|
| `loanDays`: số ngày mượn | 14 | 1 đến 365 |
| `maxBooksStudent`: số cuốn tối đa của sinh viên | 5 | 1 đến 100 |
| `maxBooksLecturer`: số cuốn tối đa của giảng viên | 10 | 1 đến 100 |
| `finePerDay`: phạt mỗi ngày trễ mỗi cuốn (VND) | 5.000 | 0 đến 1.000.000 |
| `damageFineRate`: tỷ lệ phạt hỏng trên giá sách | 0,5 | 0 đến 100, tối đa 3 chữ số thập phân |
| `lostFineRate`: tỷ lệ phạt mất trên giá sách | 1,0 | 0 đến 100, tối đa 3 chữ số thập phân |
| `holdDays`: số ngày giữ sách đặt trước | 3 | 1 đến 30 |
| `maxRenewals`: số lần gia hạn tối đa | 1 | 0 đến 100 |

## 6. Yêu cầu chức năng

### 6.1 Xác thực và phân quyền

**FR-01 Đăng nhập, đăng xuất.** Dùng Keycloak, OIDC Authorization Code + PKCE (S256). Giao diện tự làm mới token. Đăng xuất kết thúc cả phiên Keycloak.

**FR-02 Đăng ký, quên mật khẩu.** Công khai, dùng trang của Keycloak. Tài khoản mới có vai trò `READER`. Đặt lại mật khẩu qua email. Phải xác minh email trước khi vào hệ thống (CH-07).

**FR-03 Thông tin và quyền của tôi.** Quyền: đăng nhập. Trả thông tin người dùng, vai trò, danh sách mã quyền, mã độc giả. Người có vai trò `READER` chưa có hồ sơ thì hệ thống tạo hồ sơ: mã thẻ `DG` + 6 số, loại `STUDENT`, hạn thẻ 1 năm. Hai yêu cầu đồng thời chỉ tạo một hồ sơ. Nếu đã có hồ sơ cùng email chưa gắn tài khoản và email đã xác minh thì gắn tài khoản vào hồ sơ đó, không tạo mới. Email đã thuộc hồ sơ của tài khoản khác thì không tạo, báo liên hệ thủ thư (CH-07).

**FR-04 Kiểm tra quyền ở API.** Mọi API nghiệp vụ kiểm tra chữ ký, hạn và nơi cấp token, rồi kiểm tra mã quyền. Trả 401 hoặc 403 dạng JSON. Đây là lớp bảo vệ chính; giao diện chỉ hỗ trợ.

**FR-05 Kiểm tra quyền ở giao diện.** Ẩn menu và nút không có quyền. Vào thẳng đường dẫn không có quyền thì hiện trang 403.

**FR-06 Quản lý vai trò.** Quyền: `ROLE_MANAGE`; người có `USER_MANAGE` được xem danh sách để gán. Tên khớp `^[A-Z][A-Z0-9_]{2,30}$`; trùng trả 409. Vai trò mới chưa có quyền nào. Không xóa được `ADMIN`, `LIBRARIAN`, `READER` (400).

**FR-07 Ma trận vai trò × quyền.** Quyền: `ROLE_MANAGE`. Hàng là quyền nhóm theo module, cột là vai trò. Thay đổi có hiệu lực ở lần gọi API kế tiếp, không cần đăng nhập lại. Không bỏ được `ROLE_MANAGE` khỏi `ADMIN` (400). Mã quyền không tồn tại trả 400. Mỗi lần đổi ghi nhật ký.

**FR-08 Quản lý người dùng.** Quyền: `USER_MANAGE`. Tìm theo từ khóa, vai trò, trạng thái. Tạo với mật khẩu tạm, người dùng phải đổi ở lần đăng nhập đầu. Trùng tên đăng nhập hoặc email trả 409. Vai trò chọn khi tạo theo giới hạn gán vai trò của FR-09.

**FR-09 Khóa, gán vai trò, đặt lại mật khẩu.** Quyền: `USER_MANAGE`. Không tự khóa chính mình (400). Gán, thu hồi vai trò có hiệu lực khi token được làm mới (tối đa 5 phút). Người không có `ROLE_MANAGE` chỉ gán, thu hồi được vai trò mà mọi quyền của nó mình đều có, ngược lại 403. Người không có `ROLE_MANAGE` cũng không được sửa thông tin, khóa, mở khóa, đặt lại mật khẩu của người có quyền mà mình không có (403). Không ai tự thu hồi vai trò `ADMIN` của mình (400) (CH-08).

**FR-10 Nhật ký hoạt động.** Quyền xem: `AUDIT_VIEW`. Ghi người làm, hành động, đối tượng, địa chỉ IP, thời điểm. Hành động: `LOGIN`, `LOGIN_ERROR`, `CREATE`, `UPDATE`, `DELETE`, `BORROW`, `RETURN`, `RENEW`, `RESERVE`, `CANCEL`, `PAY_FINE`, `PERMISSION_CHANGE`, `IMPORT`, `RESET_PASSWORD`. Lọc theo người dùng, hành động, khoảng thời gian. Không sửa, xóa được nhật ký qua ứng dụng.

### 6.2 Danh mục và sách

**FR-11 Danh mục.** Thể loại, tác giả, nhà xuất bản. Xem: công khai. Ghi: `BOOK_MANAGE`. Trùng tên trả 409. Không xóa mục đang có sách dùng (409).

**FR-12 Đầu sách.** Quyền: `BOOK_MANAGE`. Trường: ISBN, tên, tác giả, thể loại, nhà xuất bản, năm, mô tả, giá. Bắt buộc tất cả trừ mô tả; có ít nhất một tác giả. Giá phải lớn hơn 0 (CH-04). ISBN trùng trả 409. Không xóa sách còn bản sao đang mượn hoặc đã có lịch sử mượn, đặt trước (409).

**FR-13 Ảnh bìa.** Tải lên: `BOOK_MANAGE`; xem: công khai. Nhận JPG, PNG, tối đa 2 MB, kiểm tra theo nội dung file chứ không chỉ phần mở rộng.

**FR-14 Bản sao.** Xem: `BOOK_VIEW`. Ghi: `BOOK_MANAGE`. Mã vạch duy nhất (409). Sửa được kệ và trạng thái, nhưng không đổi tay sang hoặc khỏi `BORROWED`, `RESERVED`. Không xóa bản sao đang mượn hoặc có lịch sử (409).

**FR-15 Tra cứu.** Công khai. Tìm theo tên, tác giả, ISBN; không phân biệt hoa thường và dấu. Lọc theo thể loại, tác giả, nhà xuất bản, năm, còn sẵn. Sắp xếp theo tên, năm, ngày thêm; trường khác trả 400.

**FR-16 Chi tiết và sách tương tự.** Công khai. Hiện tổng số bản sao và số bản sẵn sàng. Sách tương tự: cùng thể loại hoặc tác giả, không gồm chính nó.

**FR-17 Gợi ý.** Quyền: đăng nhập. Dựa trên thể loại, tác giả của sách đã mượn, kết hợp số lượt mượn. Không gợi ý sách đã mượn. Độc giả chưa mượn gì thấy sách được mượn nhiều. Khách không thấy mục gợi ý, chỉ thấy ô tra cứu và sách mới thêm (FR-15).

**FR-18 Import.** Quyền: `BOOK_IMPORT`. File `.xlsx`, tối đa 5 MB, có file mẫu để tải. Kiểm tra từng dòng theo cùng quy tắc FR-12, gồm giá lớn hơn 0. Mặc định có một dòng lỗi thì không ghi gì; chọn "bỏ qua dòng lỗi" thì chỉ ghi dòng đúng. Luôn báo lỗi theo số dòng.

**FR-19 Export sách.** Quyền: `BOOK_IMPORT`. Theo bộ lọc hiện tại, tiêu đề cột tiếng Việt, tối đa 5.000 dòng.

### 6.3 Độc giả

**FR-20 Tra cứu độc giả.** Quyền: `READER_VIEW`. Tìm theo mã thẻ, tên, email; lọc loại, trạng thái. Chi tiết có số sách đang mượn và số khoản phạt chưa đóng.

**FR-21 Quản lý thẻ.** Quyền: `READER_MANAGE`. Mã thẻ tự sinh. Email trùng trả 409. Hạn thẻ khi tạo không ở quá khứ. Gia hạn thẻ 1 đến 48 tháng. Khóa, mở khóa thẻ.

**FR-22 Export độc giả.** Quyền: `READER_VIEW`. Theo bộ lọc hiện tại.

**FR-23 Hồ sơ của tôi.** Quyền: đăng nhập. Sửa được họ tên, điện thoại. Không tự sửa loại độc giả, hạn thẻ, trạng thái thẻ.

### 6.4 Mượn trả

**FR-24 Quy định mượn.** Xem: đăng nhập. Sửa: `ROLE_MANAGE`. Giá trị theo mục 5. Thay đổi chỉ áp dụng cho thao tác sau đó, không tính lại hạn trả và khoản phạt đã tạo.

**FR-25 Kiểm tra điều kiện mượn.** Quyền: `LOAN_CREATE`. Nhập mã thẻ, trả thông tin độc giả, đủ điều kiện hay không, và **tất cả** lý do: thẻ bị khóa, thẻ hết hạn, còn phạt chưa đóng, đang giữ sách quá hạn, đã đạt số sách tối đa.

**FR-26 Lập phiếu mượn.** Quyền: `LOAN_CREATE`.
- Kiểm tra lại FR-25 ở server. Số đang mượn cộng số mượn mới không vượt mức tối đa.
- Bản sao phải `AVAILABLE`, hoặc `RESERVED` khi độc giả này có đặt trước `READY` của đầu sách đó. Mã vạch trùng trong phiếu trả 400.
- Hạn trả = ngày mượn + `loanDays`. Bản sao sang `BORROWED`, đặt trước `READY` sang `FULFILLED`.
- Một dòng lỗi thì không tạo phiếu. Hai thủ thư mượn cùng một bản sao thì chỉ một người thành công.

**FR-27 Tra cứu phiếu mượn và đặt trước.** Quyền: `LOAN_CREATE`. Phiếu mượn lọc theo độc giả, trạng thái, quá hạn. Đặt trước lọc theo trạng thái.

**FR-28 Tra lượt mượn theo mã vạch.** Quyền: `LOAN_RETURN`. Trả phiếu, độc giả, số ngày trễ, phạt trễ dự kiến. Không có lượt mượn mở thì trả 404.

**FR-29 Trả sách và tính phạt.** Quyền: `LOAN_RETURN`. Tình trạng: `GOOD`, `DAMAGED`, `LOST`.
- Phạt trễ = số ngày trễ × `finePerDay`. Phạt hỏng = giá × `damageFineRate`. Phạt mất = giá × `lostFineRate`.
- Vừa trễ vừa hỏng hoặc mất thì tạo hai khoản riêng. Số tiền bằng 0 thì không tạo.
- Trả tốt: bản sao chuyển cho người chờ đầu tiên (FR-31) hoặc về `AVAILABLE`.
- Trả nhiều cuốn trong một lần; một cuốn lỗi thì hủy cả lần trả. Sách đã trả thì báo lỗi, không tính phạt lần hai.

**FR-30 Đặt trước.** Quyền: `RESERVATION_OWN`.
- Thẻ phải hợp lệ (mục 5, CH-02) và không đang giữ sách quá hạn (CH-05). Đạt số sách tối đa vẫn được đặt, vì số lượng được kiểm tra khi mượn.
- Chỉ đặt khi không còn bản `AVAILABLE`. Không đặt sách mình đang mượn hoặc đang đặt.
- Xem vị trí trong hàng đợi. Hủy được khi `WAITING` hoặc `READY`; hủy `READY` thì sách chuyển cho người kế tiếp.

**FR-31 Hàng đợi và hết hạn giữ.** Hệ thống tự chạy. Xếp theo thời điểm đặt. Khi có bản sẵn sàng (trả tốt, nhập bản sao mới, sửa trạng thái về sẵn sàng), người đầu hàng sang `READY`, bản sao sang `RESERVED`, giữ `holdDays` ngày và gửi thông báo. 00:05 mỗi ngày, đặt trước quá hạn giữ sang `EXPIRED` và sách chuyển cho người kế tiếp hoặc về `AVAILABLE`. Thẻ hết hợp lệ sau khi đã đặt thì vẫn giữ chỗ: độc giả có `holdDays` ngày để đóng phạt hoặc gia hạn thẻ, nếu không thì FR-26 từ chối cho mượn và đặt trước tự hết hạn.

**FR-32 Sách của tôi.** Quyền: `LOAN_VIEW_OWN`. Sách đang mượn (hạn trả, số ngày còn lại, số lần đã gia hạn), lịch sử, khoản phạt. Chỉ thấy dữ liệu của mình.

**FR-33 Gia hạn.** Quyền: `LOAN_RENEW_OWN`. Hạn mới = hạn cũ + `loanDays`. Từ chối kèm lý do (400) khi: thẻ không hợp lệ (mục 5, CH-03), sách đã trả, đã quá hạn, hết `maxRenewals`, có người đang chờ đầu sách này. Lượt mượn của người khác trả 404.

**FR-34 Danh sách khoản phạt.** Quyền: `FINE_MANAGE`. Lọc theo trạng thái, độc giả.

**FR-35 Thu phạt.** Quyền: `FINE_MANAGE`. Thu đủ từng khoản bằng tiền mặt; ghi thời điểm và người thu. Khoản đã thu trả 409; hai người thu cùng lúc thì chỉ một lần được ghi.

**FR-36 Biên nhận PDF.** Quyền: `FINE_MANAGE`. Chỉ in cho khoản đã thu; chưa thu trả 400. Hiển thị đúng tiếng Việt.

### 6.5 Báo cáo và thông báo

**FR-37 Dashboard.** Quyền: `REPORT_VIEW`. Tổng đầu sách, bản sao, đang mượn, quá hạn, độc giả hoạt động, tiền phạt chưa thu; lượt mượn theo tháng, sách mượn nhiều, tỷ trọng thể loại.

**FR-38 Báo cáo.** Quyền: `REPORT_VIEW`. Ba loại: mượn trả theo kỳ, quá hạn hiện tại, tiền phạt theo kỳ. Định dạng PDF hoặc XLSX. Báo cáo quá hạn lấy tại thời điểm xuất, không cần kỳ. Hai loại còn lại cần đủ ngày đầu và ngày cuối, ngày đầu không sau ngày cuối, tối đa 366 ngày; sai trả 400.

**FR-39 Export phiếu mượn.** Quyền: `LOAN_CREATE` (CH-01). Theo bộ lọc hiện tại của SCR-12.

**FR-40 Thông báo.** Quyền: đăng nhập. Danh sách, số chưa đọc, đánh dấu đã đọc từng cái hoặc tất cả. Loại: `DUE_SOON`, `OVERDUE`, `RESERVATION_READY`, `SYSTEM`. Chỉ thấy thông báo của mình.

**FR-41 Nhắc hạn.** Hệ thống chạy 07:00 mỗi ngày. Nhắc khi còn 2 ngày đến hạn và ngày đầu tiên quá hạn, bằng thông báo và email. Chạy lại trong ngày không gửi trùng. Email lỗi thì vẫn lưu thông báo và ghi log.

## 7. Yêu cầu phi chức năng

| Mã | Yêu cầu | Cách kiểm tra |
|---|---|---|
| NFR-01 | Đăng nhập bằng Authorization Code + PKCE; ứng dụng không lưu mật khẩu | Xem cấu hình realm và luồng đăng nhập |
| NFR-02 | API không giữ phiên; token truy cập sống 5 phút | Cấu hình realm |
| NFR-03 | Khóa tạm tài khoản sau 5 lần nhập sai | Thử nhập sai |
| NFR-04 | Mọi API được kiểm tra với từng vai trò: đúng 200, 401 hoặc 403 | Test tự động theo ma trận quyền |
| NFR-05 | Độc giả không đọc, sửa được dữ liệu của người khác | Test tự động |
| NFR-06 | Bí mật đặt ở biến môi trường, không nằm trong repo | Xem diff trước khi merge |
| NFR-07 | Tra cứu sách: 95% trong 30 lần gọi API dưới 1 giây với 10.000 đầu sách | Script đo |
| NFR-08 | Giao diện tiếng Việt, dùng được ở 1440 px; SCR-01 đến SCR-06 dùng được ở 375 px | Kiểm tra tay |
| NFR-09 | Có trạng thái đang tải, rỗng, lỗi ở mọi màn hình có dữ liệu | Kiểm tra tay |
| NFR-10 | Lập phiếu, trả sách, thu phạt chạy trong một giao dịch và an toàn khi có hai yêu cầu đồng thời | Test tích hợp |
| NFR-11 | Cấu trúc CSDL do Flyway quản lý | Khởi tạo từ CSDL trống |
| NFR-12 | Lớp service đạt độ phủ test từ 70% | Báo cáo JaCoCo |
| NFR-13 | Chạy cả hệ thống bằng `docker compose up -d --build` | Chạy trên máy sạch |
| NFR-14 | Có tài khoản demo cho 3 vai trò ở môi trường phát triển | Đăng nhập thử |
| NFR-15 | API có tài liệu OpenAPI tự sinh | Mở trang Swagger |

So với SRS cũ, bỏ quy trình Jira cũ. CI/CD bằng GitHub Actions là yêu cầu của môn học, mô tả ở [quy trình đóng góp](../../CONTRIBUTING.md), không đặt mã NFR.

## 8. Câu hỏi mở

Không còn câu nào mở. CH-01 đến CH-08 đã chốt, xem mục 5 của [00](00-ma-tran-truy-vet.md).
