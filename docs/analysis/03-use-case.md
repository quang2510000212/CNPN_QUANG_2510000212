# 03. Đặc tả use case

Mã lấy từ [ma trận truy vết](00-ma-tran-truy-vet.md). Bối cảnh và quy định mượn trả xem [BRD](01-brd.md).

Quy ước: "Công khai" là không cần đăng nhập; "Đăng nhập" là chỉ cần phiên hợp lệ. Mọi use case cần đăng nhập có ngoại lệ chung: chưa đăng nhập trả 401, thiếu quyền trả 403, dữ liệu sai định dạng trả 400.

## Sơ đồ tổng quan

```mermaid
flowchart LR
    K["Khách"]
    DG["Độc giả"]
    TT["Thủ thư"]
    AD["Admin"]
    SCH["Bộ lập lịch"]

    subgraph HT["Hệ thống thư viện"]
        G1(["Xác thực và tài khoản<br/>UC-01 đến UC-03"])
        G2(["Phân quyền và quản trị<br/>UC-04 đến UC-08"])
        G3(["Tra cứu và gợi ý<br/>UC-09 đến UC-11"])
        G4(["Quản lý sách<br/>UC-12 đến UC-16"])
        G5(["Độc giả<br/>UC-17, UC-18"])
        G6(["Mượn trả và phạt<br/>UC-19, UC-20, UC-24, UC-29"])
        G7(["Tự phục vụ<br/>UC-21 đến UC-23"])
        G8(["Báo cáo<br/>UC-25, UC-26"])
        G9(["Thông báo và tác vụ tự động<br/>UC-27, UC-28, UC-30"])
    end

    K --- G1
    K --- G3
    DG --- G1
    DG --- G3
    DG --- G5
    DG --- G7
    DG --- G9
    TT --- G1
    TT --- G4
    TT --- G5
    TT --- G6
    TT --- G8
    TT --- G9
    AD --- G1
    AD --- G2
    AD --- G8
    SCH --- G9
```

Sơ đồ vẽ actor chính. Quyền thực tế do ma trận vai trò và quyền quyết định.

## Đặc tả

### UC-01 Đăng nhập, đăng xuất

- **Actor:** Mọi người dùng; Keycloak
- **FR:** FR-01
- **SCR:** SCR-01
- **Quyền:** Công khai
- **Tiền điều kiện:** Có tài khoản đang hoạt động.

**Luồng chính**

1. Người dùng chọn Đăng nhập.
2. Ứng dụng chuyển sang trang Keycloak theo luồng Authorization Code + PKCE.
3. Người dùng nhập tên đăng nhập và mật khẩu; Keycloak xác thực.
4. Keycloak chuyển về ứng dụng kèm mã; ứng dụng đổi mã lấy token.
5. Ứng dụng tải thông tin và quyền (UC-03), hiển thị menu theo quyền.
6. Khi người dùng chọn Đăng xuất, ứng dụng kết thúc cả phiên Keycloak.

**Luồng thay thế và ngoại lệ**

- Sai mật khẩu: Keycloak báo lỗi; sau 5 lần sai thì khóa tạm, thời gian chờ tăng dần.
- Tài khoản bị khóa: không đăng nhập được.
- Token hết hạn: ứng dụng tự làm mới; không được thì yêu cầu đăng nhập lại.
- Token thiếu hoặc sai khi gọi API: 401.

**Hậu điều kiện:** Đăng nhập thì có phiên và token; đăng xuất thì phiên kết thúc. Sự kiện đăng nhập, kể cả thất bại, được đưa vào nhật ký.

### UC-02 Đăng ký, quên mật khẩu

- **Actor:** Khách; Keycloak; máy chủ email
- **FR:** FR-02
- **SCR:** SCR-01
- **Quyền:** Công khai
- **Tiền điều kiện:** Chưa đăng nhập.

**Luồng chính**

1. Khách chọn Đăng ký và nhập thông tin trên trang Keycloak.
2. Keycloak kiểm tra và tạo tài khoản với vai trò `READER`.
3. Khách xác minh email qua liên kết được gửi tới, rồi đăng nhập (UC-01).

**Luồng thay thế và ngoại lệ**

- Quên mật khẩu: nhập tên đăng nhập hoặc email, nhận email chứa liên kết, đặt mật khẩu mới.
- Tên đăng nhập hoặc email đã tồn tại, hoặc mật khẩu không đạt: Keycloak báo lỗi, không tạo tài khoản.

**Hậu điều kiện:** Có tài khoản mới hoặc mật khẩu mới.

### UC-03 Xem thông tin và quyền của tôi

- **Actor:** Người đăng nhập
- **FR:** FR-03, FR-05
- **SCR:** SCR-05
- **Quyền:** Đăng nhập
- **Tiền điều kiện:** Đã đăng nhập.

**Luồng chính**

1. Ứng dụng yêu cầu thông tin người dùng, vai trò và danh sách quyền.
2. Nếu người có vai trò `READER` chưa có hồ sơ, hệ thống tạo hồ sơ độc giả (mã thẻ `DG` + 6 số, loại sinh viên, hạn 1 năm). Nếu thủ thư đã lập hồ sơ cùng email thì gắn tài khoản vào hồ sơ đó (CH-07).
3. Giao diện ẩn menu, nút và chặn trang không đủ quyền.
4. Người dùng xem thông tin tài khoản.

**Luồng thay thế và ngoại lệ**

- Truy cập trang không đủ quyền hoặc API trả 403: hiển thị trang 403.
- Email đã thuộc hồ sơ của tài khoản khác: không tạo hồ sơ, báo liên hệ thủ thư.

**Hậu điều kiện:** Giao diện phản ánh đúng quyền hiện tại.

### UC-04 Quản lý vai trò

- **Actor:** Admin; Keycloak
- **FR:** FR-06
- **SCR:** SCR-16
- **Quyền:** `ROLE_MANAGE` (người có `USER_MANAGE` được xem danh sách để gán)
- **Tiền điều kiện:** Đã đăng nhập với quyền trên.

**Luồng chính**

1. Admin mở danh sách vai trò.
2. Admin chọn Thêm, nhập tên và mô tả.
3. Hệ thống kiểm tra tên theo mẫu `^[A-Z][A-Z0-9_]{2,30}$` và không trùng.
4. Hệ thống tạo realm role trên Keycloak và ghi nhật ký.
5. Admin có thể sửa mô tả hoặc xóa vai trò tự tạo.

**Luồng thay thế và ngoại lệ**

- Tên sai mẫu: 400. Tên trùng: 409.
- Xóa `ADMIN`, `LIBRARIAN`, `READER`: 400.
- Không tìm thấy vai trò: 404. Keycloak không phản hồi: báo lỗi, không thay đổi.

**Hậu điều kiện:** Danh sách vai trò được cập nhật; xóa vai trò thì quyền gắn với nó cũng bị xóa.

### UC-05 Quản lý ma trận quyền

- **Actor:** Admin
- **FR:** FR-04, FR-07
- **SCR:** SCR-16
- **Quyền:** `ROLE_MANAGE`
- **Tiền điều kiện:** Đã đăng nhập với quyền trên; vai trò đã tồn tại.

**Luồng chính**

1. Admin mở ma trận: hàng là quyền nhóm theo phân hệ, cột là vai trò.
2. Admin tích hoặc bỏ tích quyền của một vai trò rồi chọn Lưu.
3. Hệ thống kiểm tra mã quyền hợp lệ.
4. Hệ thống lưu vào PostgreSQL, xóa cache quyền, ghi nhật ký đổi quyền.
5. Từ lần gọi API kế tiếp, API kiểm tra theo quyền mới.

**Luồng thay thế và ngoại lệ**

- Bỏ `ROLE_MANAGE` khỏi `ADMIN`: 400.
- Mã quyền không tồn tại: 400. Vai trò không tồn tại: 404.
- Người dùng gọi API không còn quyền: 403.

**Hậu điều kiện:** Ma trận mới có hiệu lực mà không cần sửa mã hay khởi động lại.

### UC-06 Cấu hình quy định mượn

- **Actor:** Admin
- **FR:** FR-24
- **SCR:** SCR-17
- **Quyền:** `ROLE_MANAGE` để sửa; xem qua API chỉ cần đăng nhập
- **Tiền điều kiện:** Đã đăng nhập.

**Luồng chính**

1. Admin mở màn hình quy định.
2. Admin sửa 8 tham số (xem [BRD](01-brd.md), mục 6).
3. Hệ thống kiểm tra, lưu và ghi nhật ký.

**Luồng thay thế và ngoại lệ**

- Giá trị không hợp lệ: 400, không lưu.

**Hậu điều kiện:** Giao dịch sau đó dùng quy định mới.

### UC-07 Quản lý người dùng

- **Actor:** Admin; Keycloak
- **FR:** FR-08, FR-09
- **SCR:** SCR-15
- **Quyền:** `USER_MANAGE`
- **Tiền điều kiện:** Đã đăng nhập với quyền trên.

**Luồng chính**

1. Admin tìm người dùng theo từ khóa, vai trò, trạng thái; kết quả phân trang.
2. Admin chọn Thêm, nhập tên đăng nhập, email, họ tên, mật khẩu tạm (ít nhất 8 ký tự), vai trò.
3. Hệ thống tạo tài khoản trên Keycloak; người dùng phải đổi mật khẩu khi đăng nhập lần đầu.
4. Admin sửa thông tin, gán hoặc thu hồi vai trò.
5. Admin khóa, mở khóa hoặc gửi email đặt lại mật khẩu.
6. Hệ thống ghi nhật ký mỗi thao tác.

**Luồng thay thế và ngoại lệ**

- Tên đăng nhập hoặc email đã tồn tại: 409.
- Admin tự khóa chính mình hoặc tự thu hồi vai trò `ADMIN` của mình: 400.
- Người không có `ROLE_MANAGE` gán hoặc thu hồi vai trò có quyền mà mình không có, hoặc sửa, khóa, đặt lại mật khẩu của người có quyền mà mình không có: 403 (CH-08).
- Mật khẩu tạm quá ngắn: 400. Không tìm thấy người dùng: 404.

**Hậu điều kiện:** Tài khoản và vai trò trên Keycloak được cập nhật.

### UC-08 Xem nhật ký hoạt động

- **Actor:** Admin
- **FR:** FR-10
- **SCR:** SCR-18
- **Quyền:** `AUDIT_VIEW`
- **Tiền điều kiện:** Đã đăng nhập với quyền trên.

**Luồng chính**

1. Admin mở nhật ký.
2. Admin lọc theo người dùng, hành động, khoảng thời gian.
3. Hệ thống trả danh sách phân trang.

**Luồng thay thế và ngoại lệ**

- Không có bản ghi: hiển thị trạng thái rỗng.

**Hậu điều kiện:** Không đổi dữ liệu.

### UC-09 Tra cứu sách

- **Actor:** Khách, Độc giả
- **FR:** FR-15
- **SCR:** SCR-03
- **Quyền:** Công khai
- **Tiền điều kiện:** Không.

**Luồng chính**

1. Người dùng nhập tên, tác giả hoặc ISBN (được gõ không dấu).
2. Người dùng lọc theo thể loại, tác giả, nhà xuất bản, năm, còn sẵn; chọn sắp xếp theo tên, năm hoặc ngày thêm.
3. Hệ thống trả danh sách phân trang kèm số bản sẵn sàng.
4. Người dùng chọn một sách (UC-10).

**Luồng thay thế và ngoại lệ**

- Không có kết quả: trạng thái rỗng.
- Tham số phân trang hoặc sắp xếp sai: 400; cỡ trang lớn hơn 100 được cắt về 100.

**Hậu điều kiện:** Không đổi dữ liệu.

### UC-10 Xem chi tiết và sách tương tự

- **Actor:** Khách, Độc giả
- **FR:** FR-16
- **SCR:** SCR-04
- **Quyền:** Công khai
- **Tiền điều kiện:** Sách tồn tại.

**Luồng chính**

1. Người dùng mở trang sách.
2. Hệ thống hiển thị thông tin, ảnh bìa, tổng số bản và số bản sẵn sàng.
3. Hệ thống hiển thị sách cùng thể loại hoặc tác giả.
4. Nếu hết bản sẵn sàng, Độc giả có thể đặt trước (UC-21).

**Luồng thay thế và ngoại lệ**

- Sách không tồn tại: 404.

**Hậu điều kiện:** Không đổi dữ liệu.

### UC-11 Xem sách gợi ý

- **Actor:** Độc giả
- **FR:** FR-17
- **SCR:** SCR-02
- **Quyền:** Đăng nhập
- **Tiền điều kiện:** Đã đăng nhập.

**Luồng chính**

1. Độc giả mở trang chủ.
2. Hệ thống gợi ý theo thể loại, tác giả đã mượn kết hợp độ phổ biến, loại sách đã mượn.
3. Độc giả chọn một sách để xem chi tiết.

**Luồng thay thế và ngoại lệ**

- Chưa có lịch sử mượn: hiển thị sách được mượn nhiều.

**Hậu điều kiện:** Không đổi dữ liệu.

### UC-12 Quản lý thể loại, tác giả, nhà xuất bản

- **Actor:** Thủ thư
- **FR:** FR-11
- **SCR:** SCR-08
- **Quyền:** `BOOK_MANAGE` để ghi; xem danh sách là công khai
- **Tiền điều kiện:** Đã đăng nhập với quyền trên.

**Luồng chính**

1. Thủ thư chọn loại danh mục.
2. Thủ thư thêm, sửa hoặc xóa một mục.
3. Hệ thống kiểm tra, lưu và ghi nhật ký.

**Luồng thay thế và ngoại lệ**

- Tên trùng: 409.
- Xóa mục đang có sách sử dụng: 409.

**Hậu điều kiện:** Danh mục được cập nhật.

### UC-13 Quản lý đầu sách

- **Actor:** Thủ thư
- **FR:** FR-12, FR-13
- **SCR:** SCR-07
- **Quyền:** `BOOK_MANAGE`; xem danh sách cần `BOOK_VIEW`
- **Tiền điều kiện:** Đã đăng nhập; thể loại, tác giả, nhà xuất bản đã có.

**Luồng chính**

1. Thủ thư chọn Thêm hoặc Sửa sách.
2. Thủ thư nhập ISBN, tên, tác giả, thể loại, nhà xuất bản, năm, mô tả, giá (bắt buộc lớn hơn 0).
3. Hệ thống kiểm tra, lưu và ghi nhật ký.
4. Thủ thư tải ảnh bìa JPG hoặc PNG, tối đa 2 MB.
5. Khi cần, thủ thư xóa đầu sách.

**Luồng thay thế và ngoại lệ**

- ISBN trùng: 409. Giá trống hoặc không lớn hơn 0: 400.
- Xóa sách có bản sao đang mượn hoặc có lịch sử mượn, đặt trước: 409.
- Ảnh quá lớn hoặc sai định dạng: 400.

**Hậu điều kiện:** Đầu sách và ảnh bìa được cập nhật.

### UC-14 Quản lý bản sao

- **Actor:** Thủ thư
- **FR:** FR-14
- **SCR:** SCR-07
- **Quyền:** `BOOK_VIEW` để xem; `BOOK_MANAGE` để ghi
- **Tiền điều kiện:** Đầu sách tồn tại.

**Luồng chính**

1. Thủ thư mở danh sách bản sao của một đầu sách.
2. Thủ thư thêm bản sao (mã vạch, vị trí kệ) hoặc sửa kệ, trạng thái, hoặc xóa.
3. Hệ thống kiểm tra, lưu và ghi nhật ký.

**Luồng thay thế và ngoại lệ**

- Mã vạch trùng: 409.
- Xóa bản sao đang mượn hoặc có lịch sử: 409.
- Đổi tay sang hoặc khỏi trạng thái đang mượn, đang giữ cho người đặt trước: 400.

**Hậu điều kiện:** Bản sao được cập nhật.

### UC-15 Import sách từ Excel

- **Actor:** Thủ thư
- **FR:** FR-18
- **SCR:** SCR-07
- **Quyền:** `BOOK_IMPORT`
- **Tiền điều kiện:** Đã đăng nhập; có file `.xlsx` đúng mẫu, tối đa 5 MB.

**Luồng chính**

1. Thủ thư tải file mẫu và điền dữ liệu (giá bắt buộc lớn hơn 0).
2. Thủ thư chọn file, tùy chọn Bỏ qua dòng lỗi.
3. Hệ thống kiểm tra từng dòng.
4. Hệ thống lưu sách và bản sao, trả số dòng đã nhập, đã bỏ qua và lỗi theo dòng.

**Luồng thay thế và ngoại lệ**

- Có dòng lỗi và không chọn bỏ qua: không ghi dòng nào.
- File sai định dạng, sai mẫu, hỏng hoặc quá lớn: 400.

**Hậu điều kiện:** Dữ liệu hợp lệ được lưu, có nhật ký import.

### UC-16 Export sách ra Excel

- **Actor:** Thủ thư
- **FR:** FR-19
- **SCR:** SCR-07
- **Quyền:** `BOOK_IMPORT`
- **Tiền điều kiện:** Đã đăng nhập.

**Luồng chính**

1. Thủ thư đặt bộ lọc trên danh sách sách.
2. Thủ thư chọn Export.
3. Hệ thống trả file `.xlsx` với tiêu đề cột tiếng Việt.

**Luồng thay thế và ngoại lệ**

- Không có sách khớp bộ lọc: file chỉ có dòng tiêu đề.

**Hậu điều kiện:** Không đổi dữ liệu.

### UC-17 Quản lý hồ sơ độc giả và thẻ

- **Actor:** Thủ thư
- **FR:** FR-20, FR-21, FR-22
- **SCR:** SCR-09
- **Quyền:** `READER_VIEW` để xem và export; `READER_MANAGE` để ghi
- **Tiền điều kiện:** Đã đăng nhập.

**Luồng chính**

1. Thủ thư tìm theo mã thẻ, tên, email; lọc loại và trạng thái.
2. Thủ thư xem chi tiết: số sách đang mượn, số khoản phạt chưa đóng.
3. Thủ thư thêm hoặc sửa độc giả; mã thẻ tự sinh.
4. Thủ thư gia hạn thẻ (1 đến 48 tháng), khóa hoặc mở khóa thẻ.
5. Thủ thư export danh sách theo bộ lọc khi cần.

**Luồng thay thế và ngoại lệ**

- Email trùng: 409. Số tháng ngoài khoảng: 400.

**Hậu điều kiện:** Hồ sơ và thẻ được cập nhật.

### UC-18 Cập nhật hồ sơ cá nhân

- **Actor:** Độc giả
- **FR:** FR-23
- **SCR:** SCR-05
- **Quyền:** Đăng nhập
- **Tiền điều kiện:** Có hồ sơ độc giả.

**Luồng chính**

1. Độc giả mở trang tài khoản.
2. Độc giả sửa họ tên, điện thoại.
3. Hệ thống kiểm tra và lưu hồ sơ của chính người đó.

**Luồng thay thế và ngoại lệ**

- Dữ liệu không hợp lệ: 400.

**Hậu điều kiện:** Hồ sơ được cập nhật.

### UC-19 Lập phiếu mượn

- **Actor:** Thủ thư
- **FR:** FR-25, FR-26
- **SCR:** SCR-10
- **Quyền:** `LOAN_CREATE`
- **Tiền điều kiện:** Đã đăng nhập; độc giả có thẻ; bản sao có mã vạch.

**Luồng chính**

1. Thủ thư nhập mã thẻ.
2. Hệ thống kiểm tra điều kiện, hiển thị độc giả, số sách đang mượn, mức tối đa, khoản phạt chưa đóng.
3. Thủ thư quét hoặc nhập mã vạch các bản sao.
4. Thủ thư xác nhận.
5. Hệ thống kiểm tra lại điều kiện, từng bản sao (sẵn sàng, hoặc đang giữ cho đúng người này) và tổng số sách.
6. Hệ thống tạo phiếu, hạn trả = ngày mượn + `loanDays`.
7. Bản sao chuyển đang mượn; đặt trước đang giữ chuyển hoàn tất; ghi nhật ký.

**Luồng thay thế và ngoại lệ**

- Mã thẻ không tồn tại: 404.
- Thẻ bị khóa, hết hạn, còn phạt chưa đóng, đang giữ sách quá hạn, hoặc đã đạt số sách tối đa: 400 kèm mọi lý do.
- Mượn thêm làm vượt mức tối đa: 400.
- Mã vạch không tồn tại, trùng trong phiếu, hoặc bản sao không cho mượn được: 400, không lập phiếu.
- Danh sách mã vạch rỗng: 400.

**Hậu điều kiện:** Phiếu mượn được lưu đầy đủ; nếu lỗi thì không thay đổi gì.

### UC-20 Trả sách và tính phạt

- **Actor:** Thủ thư
- **FR:** FR-28, FR-29
- **SCR:** SCR-11
- **Quyền:** `LOAN_RETURN`
- **Tiền điều kiện:** Đã đăng nhập; bản sao đang được mượn.

**Luồng chính**

1. Thủ thư quét mã vạch.
2. Hệ thống hiển thị phiếu, độc giả, số ngày trễ, phạt trễ dự kiến.
3. Thủ thư chọn tình trạng từng cuốn: tốt, hỏng hoặc mất; xác nhận.
4. Hệ thống ghi ngày trả và tình trạng.
5. Nếu trễ, tạo khoản phạt trễ = số ngày trễ × `finePerDay`.
6. Nếu hỏng hoặc mất, tạo thêm khoản phạt = giá sách × `damageFineRate` hoặc `lostFineRate`; bản sao mang trạng thái tương ứng.
7. Nếu tốt và có người đang chờ, bản sao được giữ cho người đầu hàng đợi trong `holdDays` ngày và gửi thông báo; không có thì bản sao sẵn sàng.
8. Hệ thống ghi nhật ký, trả danh sách sách đã trả và khoản phạt.

**Luồng thay thế và ngoại lệ**

- Không có lượt mượn đang mở cho mã vạch: 404.
- Danh sách rỗng, trùng lượt mượn hoặc sách đã trả: 400.
- Trả trễ và hỏng hoặc mất: tạo cả hai khoản phạt.

**Hậu điều kiện:** Lượt mượn đóng; khoản phạt ở trạng thái chưa đóng; bản sao và đặt trước được cập nhật.

### UC-21 Đặt trước sách

- **Actor:** Độc giả
- **FR:** FR-30
- **SCR:** SCR-04, SCR-06
- **Quyền:** `RESERVATION_OWN`
- **Tiền điều kiện:** Đã đăng nhập; có hồ sơ độc giả; thẻ không bị khóa, còn hạn, không còn phạt chưa đóng; không đang giữ sách quá hạn.

**Luồng chính**

1. Độc giả mở trang sách không còn bản sẵn sàng và chọn Đặt trước.
2. Hệ thống kiểm tra thẻ, khoản phạt, sách quá hạn, và sách này chưa được người này đặt hoặc đang mượn.
3. Hệ thống tạo đặt trước trạng thái đang chờ, xếp cuối hàng đợi, ghi nhật ký.
4. Độc giả theo dõi đặt trước ở màn hình Sách của tôi.
5. Khi đến lượt, độc giả nhận thông báo và đến mượn trong `holdDays` ngày (UC-19).

**Luồng thay thế và ngoại lệ**

- Thẻ bị khóa, hết hạn, còn phạt chưa đóng hoặc đang giữ sách quá hạn: 400 kèm lý do.
- Đạt số sách tối đa: vẫn được đặt.
- Còn bản sẵn sàng, đã đặt hoặc đang mượn sách này: 400.
- Hủy: độc giả chọn Hủy trên đặt trước đang chờ hoặc đang giữ; bản sao đang giữ được chuyển cho người kế tiếp hoặc trả về sẵn sàng.
- Hủy đặt trước không còn hiệu lực: 400. Không tìm thấy sách hoặc đặt trước: 404.
- Quá hạn giữ: xem UC-30.

**Hậu điều kiện:** Đặt trước ở một trong các trạng thái đang chờ, đang giữ, hoàn tất, đã hủy, hết hạn.

### UC-22 Gia hạn sách

- **Actor:** Độc giả
- **FR:** FR-33
- **SCR:** SCR-06
- **Quyền:** `LOAN_RENEW_OWN`
- **Tiền điều kiện:** Đã đăng nhập; có sách đang mượn.

**Luồng chính**

1. Độc giả xem sách đang mượn.
2. Độc giả chọn Gia hạn cho một cuốn.
3. Hệ thống kiểm tra: thẻ không bị khóa, còn hạn, không còn phạt chưa đóng; sách chưa trả, chưa quá hạn; chưa hết `maxRenewals`; không có người đặt trước.
4. Hệ thống cộng `loanDays` vào hạn trả, tăng số lần gia hạn, ghi nhật ký.
5. Độc giả thấy hạn trả mới.

**Luồng thay thế và ngoại lệ**

- Thẻ bị khóa, hết hạn hoặc còn phạt chưa đóng: 400 kèm lý do.
- Sách đã trả, quá hạn, hết số lần hoặc có người đặt trước: 400 kèm lý do.
- Lượt mượn không thuộc độc giả: 404.

**Hậu điều kiện:** Hạn trả và số lần gia hạn được cập nhật; bị từ chối thì không đổi.

### UC-23 Xem sách đang mượn, lịch sử và phạt

- **Actor:** Độc giả
- **FR:** FR-32
- **SCR:** SCR-06
- **Quyền:** `LOAN_VIEW_OWN`
- **Tiền điều kiện:** Đã đăng nhập; có hồ sơ độc giả.

**Luồng chính**

1. Độc giả mở Sách của tôi.
2. Hệ thống hiển thị sách đang mượn: hạn trả, số ngày còn lại, quá hạn, số lần gia hạn.
3. Độc giả xem lịch sử mượn và khoản phạt của mình.

**Luồng thay thế và ngoại lệ**

- Chưa có dữ liệu: trạng thái rỗng.

**Hậu điều kiện:** Không đổi dữ liệu; chỉ thấy dữ liệu của chính mình.

### UC-24 Thu tiền phạt, in biên nhận

- **Actor:** Thủ thư
- **FR:** FR-34, FR-35, FR-36
- **SCR:** SCR-13
- **Quyền:** `FINE_MANAGE`
- **Tiền điều kiện:** Đã đăng nhập; có khoản phạt chưa đóng.

**Luồng chính**

1. Thủ thư lọc khoản phạt theo trạng thái và độc giả.
2. Độc giả nộp tiền mặt tại quầy.
3. Thủ thư chọn Ghi nhận đã thu.
4. Hệ thống chuyển khoản phạt sang đã đóng, lưu thời điểm và người thu, ghi nhật ký.
5. Thủ thư tải biên nhận PDF và in cho độc giả.

**Luồng thay thế và ngoại lệ**

- Không tìm thấy khoản phạt: 404.
- Khoản đã thu (kể cả khi hai người thu cùng lúc): 409.
- Xin biên nhận cho khoản chưa thu: 400.

**Hậu điều kiện:** Khoản phạt đã đóng; hết khoản chưa đóng thì độc giả không còn bị chặn vì phạt.

### UC-25 Xem dashboard

- **Actor:** Thủ thư, Admin
- **FR:** FR-37
- **SCR:** SCR-14
- **Quyền:** `REPORT_VIEW`
- **Tiền điều kiện:** Đã đăng nhập.

**Luồng chính**

1. Người dùng mở dashboard.
2. Hệ thống hiển thị số đầu sách, bản sao, đang mượn, quá hạn, độc giả hoạt động, tiền phạt chưa thu.
3. Hệ thống hiển thị biểu đồ lượt mượn theo tháng, sách mượn nhiều, tỷ trọng thể loại.

**Luồng thay thế và ngoại lệ**

- Chưa có dữ liệu: số liệu bằng 0, biểu đồ rỗng.

**Hậu điều kiện:** Không đổi dữ liệu.

### UC-26 Xuất báo cáo PDF, Excel

- **Actor:** Thủ thư, Admin
- **FR:** FR-38
- **SCR:** SCR-14
- **Quyền:** `REPORT_VIEW`
- **Tiền điều kiện:** Đã đăng nhập.

**Luồng chính**

1. Người dùng chọn loại báo cáo: mượn trả, quá hạn hoặc tiền phạt.
2. Người dùng chọn kỳ (từ ngày, đến ngày) nếu loại báo cáo cần, và định dạng PDF hoặc Excel.
3. Hệ thống kiểm tra, sinh file và cho tải về.

**Luồng thay thế và ngoại lệ**

- Thiếu ngày, ngày đầu sau ngày cuối, kỳ quá 366 ngày hoặc định dạng sai: 400.
- Kỳ không có dữ liệu: file chỉ có tiêu đề, tổng bằng 0.

**Hậu điều kiện:** Không đổi dữ liệu.

### UC-27 Xem và đọc thông báo

- **Actor:** Người đăng nhập
- **FR:** FR-40
- **SCR:** SCR-05
- **Quyền:** Đăng nhập
- **Tiền điều kiện:** Đã đăng nhập.

**Luồng chính**

1. Chuông hiển thị số thông báo chưa đọc.
2. Người dùng mở danh sách thông báo của mình.
3. Người dùng đánh dấu đã đọc từng thông báo hoặc tất cả.

**Luồng thay thế và ngoại lệ**

- Không có thông báo: trạng thái rỗng.
- Thông báo không thuộc người dùng: không truy cập được.

**Hậu điều kiện:** Trạng thái đã đọc được lưu.

### UC-28 Nhắc hạn trả sách tự động

- **Actor:** Bộ lập lịch; máy chủ email
- **FR:** FR-41
- **SCR:** SCR-05
- **Quyền:** Không (tác vụ hệ thống)
- **Tiền điều kiện:** Có lượt mượn đang mở.

**Luồng chính**

1. Lúc 07:00 hằng ngày, bộ lập lịch tìm sách còn 2 ngày đến hạn và sách vừa quá hạn ngày đầu.
2. Hệ thống tạo thông báo trong ứng dụng.
3. Hệ thống gửi email cho độc giả.

**Luồng thay thế và ngoại lệ**

- Không có sách cần nhắc: kết thúc, không gửi gì.
- Chạy lại trong ngày: không nhắc trùng.
- Gửi email lỗi: vẫn lưu thông báo trong ứng dụng và ghi log.

**Hậu điều kiện:** Độc giả được nhắc.

### UC-29 Tra cứu phiếu mượn và đặt trước

- **Actor:** Thủ thư
- **FR:** FR-27, FR-39
- **SCR:** SCR-12
- **Quyền:** `LOAN_CREATE` (xem và export)
- **Tiền điều kiện:** Đã đăng nhập.

**Luồng chính**

1. Thủ thư mở danh sách phiếu mượn.
2. Thủ thư lọc theo độc giả, trạng thái, quá hạn.
3. Thủ thư mở chi tiết một phiếu: các bản sao, hạn trả, ngày trả.
4. Thủ thư chuyển sang danh sách đặt trước và lọc theo trạng thái.
5. Khi cần, thủ thư export danh sách phiếu mượn theo bộ lọc ra Excel.

**Luồng thay thế và ngoại lệ**

- Không có kết quả: trạng thái rỗng; file export chỉ có tiêu đề.
- Không tìm thấy phiếu: 404.
- Chỉ có `REPORT_VIEW` mà thiếu `LOAN_CREATE`: 403.

**Hậu điều kiện:** Không đổi dữ liệu.

### UC-30 Xử lý đặt trước hết hạn giữ sách

- **Actor:** Bộ lập lịch
- **FR:** FR-31
- **SCR:** SCR-12
- **Quyền:** Không (tác vụ hệ thống)
- **Tiền điều kiện:** Có đặt trước đang giữ sách.

**Luồng chính**

1. Lúc 00:05 hằng ngày, bộ lập lịch tìm đặt trước đang giữ đã quá hạn giữ.
2. Hệ thống chuyển đặt trước sang hết hạn.
3. Nếu còn người đang chờ, người đầu hàng đợi được giữ sách `holdDays` ngày và nhận thông báo.
4. Nếu không còn, bản sao trở lại sẵn sàng.

**Luồng thay thế và ngoại lệ**

- Không có đặt trước quá hạn: kết thúc, không thay đổi.

**Hậu điều kiện:** Không còn đặt trước quá hạn đang giữ sách; thủ thư thấy trạng thái mới ở danh sách đặt trước.
