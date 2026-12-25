# Hướng dẫn sử dụng

Mở http://localhost:5173. Cài đặt: [hướng dẫn cài đặt](huong-dan-cai-dat.md).

Menu bên trái chỉ hiện những mục tài khoản được phép dùng. Hướng dẫn này theo quyền mặc định của ba vai trò; quản trị viên có thể đổi quyền nên màn hình của bạn có thể khác.

## 1. Mọi người

- **Tìm sách, không cần đăng nhập:** "Tra cứu sách". Gõ có dấu hay không dấu đều được; lọc theo thể loại, tác giả, tình trạng.
- **Đăng ký, đăng nhập, quên mật khẩu:** nút "Đăng nhập" ở góc trên. Email xác minh và đặt lại mật khẩu của bản demo nằm ở hộp thư thử http://localhost:8025.
- **Sửa họ tên, số điện thoại:** "Tài khoản và thông báo", tab "Hồ sơ".
- **Thông báo:** bấm chuông ở góc trên. "Xem tất cả" mở danh sách đầy đủ.

## 2. Độc giả

| Việc | Cách làm |
|---|---|
| Xem sách đang mượn, hạn trả | "Sách của tôi", tab "Đang mượn" |
| Gia hạn | Bấm "Gia hạn" ở cuốn cần gia hạn. Nút mờ thì lý do ghi kèm |
| Đặt trước sách đã hết | Mở trang sách, bấm "Đặt trước" |
| Xem vị trí chờ, hủy đặt trước | "Sách của tôi", tab "Đặt trước" |
| Xem tiền phạt | "Sách của tôi", tab "Phạt". Đóng tiền mặt tại quầy |

Quy định mặc định, quản trị viên đổi được:

- Mượn 14 ngày, gia hạn một lần thêm 14 ngày. Sinh viên mượn tối đa 5 cuốn, giảng viên 10 cuốn.
- Trả trễ phạt 5.000 đ mỗi ngày. Làm hỏng phạt 50% giá sách, làm mất phạt 100%.
- Sách đặt trước được giữ 3 ngày kể từ khi có thông báo. Quá hạn thì chuyển cho người kế tiếp.

Không mượn và không đặt trước được khi thẻ bị khóa, thẻ hết hạn, còn phạt chưa đóng hoặc đang giữ sách quá hạn.

Hệ thống nhắc qua thông báo và email trước hạn trả 2 ngày và khi vừa quá hạn 1 ngày.

## 3. Thủ thư

**Cho mượn:** "Mượn trả" → "Lập phiếu mượn".

1. Nhập mã thẻ, bấm "Kiểm tra". Không đủ điều kiện thì màn hình liệt kê mọi lý do.
2. Quét hoặc gõ mã vạch từng cuốn rồi Enter.
3. Bấm "Lập phiếu". Có một cuốn lỗi thì cả phiếu chưa được ghi; bỏ dòng lỗi rồi lập lại.

**Nhận trả:** "Mượn trả" → "Trả sách".

1. Quét mã vạch, chọn tình trạng: tốt, hư hỏng hoặc mất.
2. Bấm "Xác nhận trả". Hệ thống tự tính phạt.
3. Có phạt thì bấm "Đi tới thu tiền phạt".

Sách có người đặt trước thì khi trả về được giữ cho người đầu hàng. Để riêng cuốn đó, chỉ người được giữ mới mượn được. Xem danh sách ở "Phiếu mượn và đặt trước", tab "Đặt trước".

**Việc khác:**

| Việc | Ở đâu |
|---|---|
| Thu phạt, in biên nhận | "Mượn trả" → "Thu tiền phạt" |
| Thêm, sửa sách; ảnh bìa; bản sao và mã vạch | "Quản lý sách" |
| Nhập nhiều sách từ Excel | "Quản lý sách": "Tải file mẫu", điền, rồi "Import Excel". Dòng lỗi được chỉ rõ |
| Thể loại, tác giả, nhà xuất bản | "Danh mục" |
| Thêm độc giả, gia hạn thẻ, khóa thẻ | "Độc giả" |
| Số liệu, báo cáo mượn trả, quá hạn, tiền phạt | "Dashboard và báo cáo". Kỳ báo cáo tối đa 366 ngày |
| Xuất danh sách ra Excel | Nút "Xuất Excel", lấy theo bộ lọc đang chọn |

Sách, bản sao đã từng được mượn hoặc đặt trước thì không xóa được, để giữ lịch sử.

## 4. Quản trị viên

Làm được mọi việc của thủ thư, thêm nhóm "Quản trị":

| Việc | Ở đâu |
|---|---|
| Tạo người dùng, đổi vai trò, khóa, gửi email đặt lại mật khẩu | "Người dùng" |
| Tạo vai trò | "Vai trò và quyền", tab "Vai trò" |
| Cấp, thu hồi quyền | Tab "Ma trận quyền": tích ô rồi bấm "Lưu" ở vai trò đó |
| Đổi số ngày mượn, số sách tối đa, mức phạt, số ngày giữ | "Quy định mượn" |
| Xem ai đã làm gì | "Nhật ký" |

- Đổi quyền có hiệu lực ngay ở thao tác kế tiếp, người dùng không phải đăng nhập lại.
- Vai trò mới chưa có quyền nào cho tới khi được cấp.
- Không xóa được ba vai trò gốc, không tự khóa được mình, không bỏ được quyền quản lý vai trò của `ADMIN`.
- Đổi quy định chỉ áp dụng cho phiếu lập sau đó.
