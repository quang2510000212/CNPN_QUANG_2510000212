# Kịch bản nghiệm thu (UAT)

Người dùng tự chạy và tự ghi kết quả. Người phát triển không ghi thay (`CQ2-177`).

## 1. Chuẩn bị

1. Chạy hệ thống theo [hướng dẫn cài đặt](../huong-dan-cai-dat.md).
2. Tạo dữ liệu demo, cần Node.js 20 trở lên. Chạy một lần:

   ```powershell
   node scripts/du-lieu-demo.mjs
   ```

   Ghi lại số thẻ lệnh này in ra.
3. Mở http://localhost:5173. Tài khoản `admin01`, `thuthu01`, `docgia01`; mật khẩu ở `.env.example` (hoặc `.env` nếu đã đổi).

Mã vạch demo có dạng `DEMO-<sách>-<bản>`, ví dụ `DEMO-10-1`. Chạy các mục theo thứ tự, vì mục sau dùng kết quả của mục trước.

Cột "Kết quả" ghi **Đạt** hoặc **Không đạt**; không đạt thì ghi điều nhìn thấy.

## 2. Độc giả (`docgia01`)

| # | Làm | Phải thấy | Kết quả | Ghi chú |
|---|---|---|---|---|
| 1 | Đăng nhập | Menu có "Sách của tôi", không có "Độc giả", "Mượn trả", "Quản trị" | | |
| 2 | "Tra cứu sách", tìm `truyen kieu` (không dấu) | Ra "Truyện Kiều" | | |
| 3 | "Sách của tôi", tab "Đang mượn" | Hai cuốn: "Dế Mèn phiêu lưu ký", "Nhập môn lập trình", có hạn trả | | |
| 4 | Gia hạn "Dế Mèn phiêu lưu ký" | Hạn trả lùi thêm 14 ngày; không gia hạn được lần hai | | |
| 5 | Tab "Đặt trước" | "Công nghệ phần mềm" đang chờ, vị trí 1 | | |
| 6 | Mở "Truyện Kiều" ở "Tra cứu sách" | Không có nút "Đặt trước" vì còn bản sẵn sàng | | |
| 7 | Gõ thẳng địa chỉ `/quan-ly/doc-gia` | Trang báo không có quyền | | |

## 3. Thủ thư (`thuthu01`)

| # | Làm | Phải thấy | Kết quả | Ghi chú |
|---|---|---|---|---|
| 8 | "Quản lý sách": thêm một đầu sách và một bản sao | Sách mới tìm được ở "Tra cứu sách" | | |
| 9 | "Độc giả": thêm một độc giả sinh viên | Có số thẻ mới dạng `DG…` | | |
| 10 | "Lập phiếu mượn": nhập thẻ vừa tạo, quét `DEMO-06-1` | Lập được phiếu, hạn trả sau 14 ngày | | |
| 11 | "Lập phiếu mượn": nhập thẻ của "Độc giả Demo Hai" | Không đủ điều kiện, nêu lý do đang giữ sách quá hạn | | |
| 12 | "Trả sách": quét `DEMO-03-1`, tình trạng tốt | Tạo khoản phạt trễ hạn; trễ 3 ngày là 15.000 đ (mỗi ngày 5.000 đ) | | |
| 13 | "Thu tiền phạt": thu khoản vừa tạo, tải biên nhận | Trạng thái "Đã đóng"; PDF đọc được tiếng Việt | | |
| 14 | "Trả sách": quét `DEMO-10-1`, tình trạng tốt | "Phiếu mượn và đặt trước", tab "Đặt trước": lượt của `docgia01` sẵn sàng, có hạn nhận | | |
| 15 | "Dashboard và báo cáo": xem tổng quan, xuất một file PDF và một file Excel | Số liệu và hai biểu đồ hiện ra; hai file mở được | | |

Quay lại `docgia01`:

| # | Làm | Phải thấy | Kết quả | Ghi chú |
|---|---|---|---|---|
| 16 | Bấm chuông thông báo | Có thông báo sách đặt trước đã sẵn sàng; đánh dấu đã đọc thì số trên chuông giảm | | |

## 4. Quản trị (`admin01`)

| # | Làm | Phải thấy | Kết quả | Ghi chú |
|---|---|---|---|---|
| 17 | "Vai trò và quyền": thêm vai trò `KIEM_KHO`, cấp quyền xem sách và bản sao | Vai trò mới có trong ma trận, chỉ có quyền vừa cấp | | |
| 18 | "Người dùng": gán thêm `KIEM_KHO` cho `docgia01`, rồi đăng nhập `docgia01` ở cửa sổ ẩn danh | Menu có thêm "Quản lý sách", không có nút thêm, sửa, xóa | | |
| 19 | Bỏ quyền xem sách khỏi `KIEM_KHO`; `docgia01` tải lại trang | Mất mục "Quản lý sách" | | |
| 20 | Gỡ `KIEM_KHO` khỏi `docgia01`, xóa vai trò | Xóa được | | |
| 21 | "Quy định mượn": đổi số ngày mượn thành 7, lưu, rồi đổi lại 14 | Lưu được; phiếu đã lập không đổi hạn trả | | |
| 22 | "Nhật ký": lọc theo `admin01` | Thấy các thao tác vừa làm | | |

## 5. Kết luận

| | |
|---|---|
| Người nghiệm thu | |
| Ngày | |
| Số mục đạt, không đạt | |
| Lỗi đồng ý hoãn | |
| Kết luận (đồng ý phát hành hay không) | |
