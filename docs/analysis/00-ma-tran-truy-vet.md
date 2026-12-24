# 00. Danh mục mã và ma trận truy vết

> **Trạng thái: đã duyệt ngày 2026-12-23.** Soạn lại ngày 2026-12-23 vì bộ tài liệu gốc đã thất lạc. Mã và câu chữ có thể khác bản gốc.
>
> FR lấy từ SRS của hệ thống cũ. UC-01 đến UC-28 giữ thứ tự cũ. BR, UC-29, UC-30 và SCR là phần viết mới.

File này là nơi duy nhất định nghĩa mã. Các tài liệu khác chỉ dùng lại mã ở đây. Chuỗi truy vết: BR ← FR → UC → SCR. Kiểm tra bằng `python scripts/kiem-tra-truy-vet.py`.

## 1. Yêu cầu nghiệp vụ (BR)

| Mã | Yêu cầu nghiệp vụ |
|---|---|
| BR-01 | Người dùng có một tài khoản để đăng nhập an toàn, tự đăng ký và tự lấy lại mật khẩu |
| BR-02 | Quyền gắn với vai trò; Admin đổi được quyền mà không cần sửa mã nguồn |
| BR-03 | Admin quản lý tài khoản người dùng: tạo, khóa, gán vai trò |
| BR-04 | Biết được ai đã làm gì, lúc nào |
| BR-05 | Kho sách được quản lý đến từng bản sao có mã vạch |
| BR-06 | Ai cũng tra cứu được sách và biết sách còn hay hết trước khi đến thư viện |
| BR-07 | Độc giả được gợi ý sách phù hợp |
| BR-08 | Nhập và xuất dữ liệu hàng loạt bằng Excel |
| BR-09 | Hồ sơ và thẻ độc giả được quản lý tập trung |
| BR-10 | Chỉ cho mượn khi đủ điều kiện, theo quy định cấu hình được |
| BR-11 | Tiền phạt được tính thống nhất, thu có ghi nhận và biên nhận |
| BR-12 | Độc giả tự theo dõi sách mượn, đặt trước và gia hạn trực tuyến |
| BR-13 | Có số liệu và báo cáo theo kỳ để quản lý thư viện |
| BR-14 | Độc giả được nhắc hạn trả tự động |

## 2. Yêu cầu chức năng (FR)

| Mã | Yêu cầu chức năng | BR | UC |
|---|---|---|---|
| FR-01 | Đăng nhập, đăng xuất qua Keycloak (Authorization Code + PKCE) | BR-01 | UC-01 |
| FR-02 | Tự đăng ký, đặt lại mật khẩu qua email | BR-01 | UC-02 |
| FR-03 | Lấy thông tin và quyền của tôi; tự tạo hồ sơ độc giả lần đầu | BR-01 | UC-03 |
| FR-04 | API kiểm tra quyền, trả 401 hoặc 403 | BR-02 | UC-05 |
| FR-05 | Giao diện chặn trang, ẩn menu và nút theo quyền | BR-02 | UC-03 |
| FR-06 | Quản lý vai trò | BR-02 | UC-04 |
| FR-07 | Xem và cập nhật ma trận vai trò × quyền | BR-02 | UC-05 |
| FR-08 | Tìm kiếm, tạo, sửa người dùng | BR-03 | UC-07 |
| FR-09 | Khóa, mở khóa, gán vai trò, gửi email đặt lại mật khẩu | BR-03 | UC-07 |
| FR-10 | Ghi và tra cứu nhật ký hoạt động | BR-04 | UC-08 |
| FR-11 | Quản lý thể loại, tác giả, nhà xuất bản | BR-05 | UC-12 |
| FR-12 | Quản lý đầu sách | BR-05 | UC-13 |
| FR-13 | Tải và hiển thị ảnh bìa | BR-05 | UC-13 |
| FR-14 | Quản lý bản sao | BR-05 | UC-14 |
| FR-15 | Tra cứu, lọc, sắp xếp sách | BR-06 | UC-09 |
| FR-16 | Xem chi tiết sách và sách tương tự | BR-06, BR-07 | UC-10 |
| FR-17 | Gợi ý sách cho độc giả | BR-07 | UC-11 |
| FR-18 | Import sách từ Excel | BR-08 | UC-15 |
| FR-19 | Export danh sách sách | BR-08 | UC-16 |
| FR-20 | Tìm kiếm, xem chi tiết độc giả | BR-09 | UC-17 |
| FR-21 | Thêm, sửa độc giả; gia hạn, khóa thẻ | BR-09 | UC-17 |
| FR-22 | Export danh sách độc giả | BR-08 | UC-17 |
| FR-23 | Độc giả cập nhật hồ sơ của mình | BR-09 | UC-18 |
| FR-24 | Xem và cấu hình quy định mượn | BR-10 | UC-06 |
| FR-25 | Kiểm tra điều kiện mượn | BR-10 | UC-19 |
| FR-26 | Lập phiếu mượn | BR-10 | UC-19 |
| FR-27 | Tra cứu phiếu mượn và danh sách đặt trước | BR-10 | UC-29 |
| FR-28 | Tra cứu lượt mượn đang mở theo mã vạch | BR-11 | UC-20 |
| FR-29 | Trả sách và tự tính phạt | BR-11 | UC-20 |
| FR-30 | Đặt trước, xem, hủy đặt trước | BR-12 | UC-21 |
| FR-31 | Xử lý hàng đợi và hết hạn giữ sách | BR-12 | UC-30 |
| FR-32 | Xem sách đang mượn, lịch sử, khoản phạt của mình | BR-12 | UC-23 |
| FR-33 | Độc giả gia hạn sách | BR-12 | UC-22 |
| FR-34 | Xem danh sách khoản phạt | BR-11 | UC-24 |
| FR-35 | Ghi nhận thu tiền phạt | BR-11 | UC-24 |
| FR-36 | In biên nhận PDF | BR-11 | UC-24 |
| FR-37 | Dashboard | BR-13 | UC-25 |
| FR-38 | Xuất báo cáo PDF, Excel theo kỳ | BR-13 | UC-26 |
| FR-39 | Export danh sách phiếu mượn | BR-08 | UC-29 |
| FR-40 | Thông báo trong ứng dụng | BR-14 | UC-27 |
| FR-41 | Tự động nhắc hạn qua thông báo và email | BR-14 | UC-28 |

## 3. Use case (UC)

| Mã | Use case | Actor chính | SCR |
|---|---|---|---|
| UC-01 | Đăng nhập, đăng xuất | Mọi người dùng | SCR-01 |
| UC-02 | Đăng ký, quên mật khẩu | Khách | SCR-01 |
| UC-03 | Xem thông tin và quyền của tôi | Người đăng nhập | SCR-05 |
| UC-04 | Quản lý vai trò | Admin | SCR-16 |
| UC-05 | Quản lý ma trận quyền | Admin | SCR-16 |
| UC-06 | Cấu hình quy định mượn | Admin | SCR-17 |
| UC-07 | Quản lý người dùng | Admin | SCR-15 |
| UC-08 | Xem nhật ký hoạt động | Admin | SCR-18 |
| UC-09 | Tra cứu sách | Khách, Độc giả | SCR-03 |
| UC-10 | Xem chi tiết và sách tương tự | Khách, Độc giả | SCR-04 |
| UC-11 | Xem sách gợi ý | Độc giả | SCR-02 |
| UC-12 | Quản lý thể loại, tác giả, nhà xuất bản | Thủ thư | SCR-08 |
| UC-13 | Quản lý đầu sách | Thủ thư | SCR-07 |
| UC-14 | Quản lý bản sao | Thủ thư | SCR-07 |
| UC-15 | Import sách từ Excel | Thủ thư | SCR-07 |
| UC-16 | Export sách ra Excel | Thủ thư | SCR-07 |
| UC-17 | Quản lý hồ sơ độc giả và thẻ | Thủ thư | SCR-09 |
| UC-18 | Cập nhật hồ sơ cá nhân | Độc giả | SCR-05 |
| UC-19 | Lập phiếu mượn | Thủ thư | SCR-10 |
| UC-20 | Trả sách và tính phạt | Thủ thư | SCR-11 |
| UC-21 | Đặt trước sách | Độc giả | SCR-04, SCR-06 |
| UC-22 | Gia hạn sách | Độc giả | SCR-06 |
| UC-23 | Xem sách đang mượn, lịch sử và phạt | Độc giả | SCR-06 |
| UC-24 | Thu tiền phạt, in biên nhận | Thủ thư | SCR-13 |
| UC-25 | Xem dashboard | Thủ thư, Admin | SCR-14 |
| UC-26 | Xuất báo cáo PDF, Excel | Thủ thư, Admin | SCR-14 |
| UC-27 | Xem và đọc thông báo | Người đăng nhập | SCR-05 |
| UC-28 | Nhắc hạn trả sách tự động | Bộ lập lịch | SCR-05 |
| UC-29 | Tra cứu phiếu mượn và đặt trước | Thủ thư | SCR-12 |
| UC-30 | Xử lý đặt trước hết hạn giữ sách | Bộ lập lịch | SCR-12 |

UC-28 và UC-30 chạy tự động; cột SCR là màn hình nơi người dùng thấy kết quả.

## 4. Màn hình (SCR)

"Đăng nhập" nghĩa là chỉ cần đăng nhập, không cần mã quyền. Cột Mobile đánh dấu màn hình có thêm bản 375 px.

| Mã | Màn hình | Quyền vào màn hình | Mobile |
|---|---|---|:-:|
| SCR-01 | Đăng nhập, đăng ký, quên mật khẩu (giao diện Keycloak) | Công khai | ✓ |
| SCR-02 | Trang chủ | Công khai | ✓ |
| SCR-03 | Tra cứu sách | Công khai | ✓ |
| SCR-04 | Chi tiết sách | Công khai | ✓ |
| SCR-05 | Tài khoản và thông báo | Đăng nhập | ✓ |
| SCR-06 | Sách của tôi: đang mượn, lịch sử, đặt trước, phạt | `LOAN_VIEW_OWN` | ✓ |
| SCR-07 | Quản lý sách và bản sao | `BOOK_VIEW` | |
| SCR-08 | Danh mục: thể loại, tác giả, nhà xuất bản | `BOOK_MANAGE` | |
| SCR-09 | Quản lý độc giả | `READER_VIEW` | |
| SCR-10 | Lập phiếu mượn | `LOAN_CREATE` | |
| SCR-11 | Trả sách | `LOAN_RETURN` | |
| SCR-12 | Phiếu mượn và đặt trước | `LOAN_CREATE` | |
| SCR-13 | Thu tiền phạt | `FINE_MANAGE` | |
| SCR-14 | Dashboard và báo cáo | `REPORT_VIEW` | |
| SCR-15 | Quản lý người dùng | `USER_MANAGE` | |
| SCR-16 | Vai trò và ma trận quyền | `ROLE_MANAGE` | |
| SCR-17 | Quy định mượn | `ROLE_MANAGE` | |
| SCR-18 | Nhật ký hoạt động | `AUDIT_VIEW` | |

Chuông thông báo, trang 403 và 404 là thành phần dùng chung, không có mã màn hình riêng.

## 5. Câu hỏi và quyết định

| Mã | Câu hỏi | Hệ thống cũ | Đề xuất | Ảnh hưởng | Trạng thái |
|---|---|---|---|---|---|
| CH-01 | Export phiếu mượn dùng quyền nào? | Cần `REPORT_VIEW`, nhưng màn hình chứa nút lại cần `LOAN_CREATE` | Dùng `LOAN_CREATE`: xem được danh sách thì xuất được danh sách | FR-39, SCR-12 | Đã chốt theo đề xuất, 2026-12-23 |
| CH-02 | Thẻ bị khóa, hết hạn hoặc còn nợ phạt có được đặt trước không? | Không chặn | Chặn, vì sách sẽ bị giữ cho người không mượn được | FR-30, SCR-04 | Đã chốt theo đề xuất, 2026-12-23 |
| CH-03 | Thẻ bị khóa, hết hạn hoặc còn nợ phạt có được gia hạn không? | Không chặn | Chặn, thống nhất với điều kiện mượn mới | FR-33, SCR-06 | Đã chốt theo đề xuất, 2026-12-23 |
| CH-04 | Sách chưa có giá mà bị hỏng hoặc mất thì phạt thế nào? | Giá bằng 0 nên không tạo khoản phạt, không cảnh báo | Bắt buộc nhập giá lớn hơn 0 khi thêm, sửa, import sách | FR-12, FR-18, FR-29, SCR-07 | Đã chốt theo đề xuất, 2026-12-23 |
| CH-05 | Đang giữ sách quá hạn có được mượn thêm, đặt trước không? | Vẫn được, vì chưa trả nên chưa có khoản phạt | Chặn | FR-25, FR-26, FR-30, SCR-04, SCR-10 | Đã chốt theo đề xuất, 2026-12-23 |
| CH-06 | Độc giả có cần quyền `BOOK_VIEW` không? | Có, nên thấy menu "Quản lý sách" dù chỉ xem được | Bỏ khỏi `READER`; tra cứu sách vẫn công khai | SCR-07, dữ liệu khởi tạo quyền | Đã chốt theo đề xuất, 2026-12-23 |
| CH-07 | Người mới đăng ký có email trùng hồ sơ thủ thư đã lập thì sao? | Chưa đối chiếu | Bật xác minh email; email đã xác minh thì gắn tài khoản vào hồ sơ có sẵn, không tạo hồ sơ thứ hai | FR-02, FR-03, FR-21, SCR-05 | Đã chốt theo đề xuất, 2026-12-23 |
| CH-08 | Người có `USER_MANAGE` mà không có `ROLE_MANAGE` có được gán vai trò `ADMIN` cho mình không? Admin có được tự bỏ vai trò `ADMIN` không? | Chưa đối chiếu | Không có `ROLE_MANAGE` thì chỉ gán, thu hồi được vai trò mà mọi quyền của nó mình đều có. Không ai tự bỏ vai trò `ADMIN` của mình | FR-08, FR-09, SCR-15 | Đã chốt theo đề xuất, 2026-12-23; mở rộng cho sửa, khóa, đặt lại mật khẩu, 2026-12-25 |
