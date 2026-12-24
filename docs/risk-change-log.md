# Rủi ro và nhật ký thay đổi

Cập nhật cuối mỗi sprint. Mã lấy từ [00](analysis/00-ma-tran-truy-vet.md), lịch từ [kế hoạch sprint](analysis/05-ke-hoach-sprint.md).

## 1. Rủi ro

Khả năng và ảnh hưởng là đánh giá định tính tại ngày 2026-12-23. "GĐ" là giai đoạn.

| Mã | Rủi ro | Khả năng | Ảnh hưởng | Cách giảm | Dấu hiệu | Sprint |
|---|---|---|---|---|---|---|
| R-01 | Backend chưa build lần nào | Vừa | Cao | Dựng khung và chạy `mvn -B verify` trước khi giao code tính năng | Build lỗi, không tải được thư viện | 1 |
| R-02 | Java mặc định trên máy là 1.8 | Cao | Vừa | Đặt `JAVA_HOME` sang JDK 21 trước khi chạy Maven | Lỗi phiên bản class hoặc `release 21` | 1 đến 4 |
| R-03 | Docker Desktop đang tắt | Cao | Vừa | Bật trước khi làm; kiểm tra trước test tích hợp | Compose, Testcontainers không kết nối được | 1 đến 4 |
| R-04 | Địa chỉ issuer Keycloak khác nhau giữa trình duyệt và container | Cao | Cao | Cố định một issuer công khai, cấu hình riêng địa chỉ nội bộ lấy khóa; thử đăng nhập qua Compose ngay đầu sprint | Đăng nhập được nhưng API trả 401 | 1 |
| R-05 | Vai trò mặc định trong Keycloak là composite, lọc người dùng theo vai trò (FR-08) có thể sót người tự đăng ký | Vừa | Vừa | Test với tài khoản tự đăng ký; gán trực tiếp `READER` hoặc lọc theo vai trò hiệu lực | Người tự đăng ký vắng trong kết quả lọc `READER` | 2 |
| R-06 | Admin tự mất vai trò `ADMIN` | Thấp | Cao | Khôi phục qua Keycloak console, ghi vào hướng dẫn; API chặn tự thu hồi (CH-08) | Admin nhận 403 ở SCR-15, SCR-16 | 2 |
| R-07 | Sai múi giờ khi tính ngày trễ, dẫn đến sai phạt | Vừa | Cao | `Clock` tiêm được, Asia/Ho_Chi_Minh; test ranh giới ngày | Số ngày trễ lệch 1, nhất là lúc 00:00 đến 07:00 | 3, 4 |
| R-08 | Hai yêu cầu đồng thời (tạo hồ sơ, mượn một bản sao, thu phạt) | Vừa | Cao | Giao dịch, khóa và ràng buộc ở CSDL; test đồng thời | Bản ghi trùng, một bản sao có hai lượt mượn mở | 1, 3, 4 |
| R-09 | Sprint 2 nhiều FR nhất (13) | Cao | Vừa | Chốt hợp đồng API sớm, FE và BE làm song song | Hết tuần 3 chưa merge được phần sách | 2 |
| R-10 | Tuần 7 quá tải: 9 FR cộng việc bổ sung đặt trước | Cao | Cao | Làm FR-30, FR-31 trước; đề xuất cắt theo thứ tự FR-17, FR-22, FR-39, chỉ cắt khi người dùng duyệt | Giữa tuần 7 chưa xong FR-30, FR-31 | 4 |
| R-11 | Quy định mượn và hiện trạng là giả định, thư viện chưa xác nhận | Vừa | Vừa | Để tham số cấu hình được (FR-24); hỏi thư viện nếu có đầu mối | Người duyệt hoặc thư viện nêu quy định khác | 3 |
| R-12 | Figma gói Starter giới hạn 20 lượt đọc mỗi tháng, seat View | Cao | Vừa | Gom lượt đọc, lưu lại thông tin đã đọc; dựa vào tài liệu thiết kế UI | Gần hết hoặc bị từ chối lượt gọi | GĐ 1, 1 đến 4 |
| R-13 | `gh` hết phiên đăng nhập, không tạo và merge PR bằng lệnh được (đã đăng nhập 2026-12-23) | Thấp | Vừa | Người dùng đăng nhập `gh`, hoặc tạo PR trên web | `gh auth status` báo chưa đăng nhập | GĐ 1, 1 |
| R-14 | Antigravity hết hạn mức | Vừa | Vừa | Giao frontend cho subagent Sonnet | Lượt giao việc bị từ chối | 1 đến 4 |
| R-15 | Bộ tài liệu gốc thất lạc, mã soạn lại có thể khác bản gốc | Vừa | Vừa | Lấy [00](analysis/00-ma-tran-truy-vet.md) làm nguồn mã duy nhất; chạy script truy vết | Mã trong tài liệu hay bài nộp cũ không khớp | GĐ 1, 1 đến 4 |
| R-17 | Một người thực hiện toàn bộ: khối lượng lớn, không có thành viên khác để rà soát chéo | Cao | Cao | AI rà soát và đăng nhận xét trên PR; hỏi giảng viên có chấp nhận không; cắt FR-17, FR-22, FR-39 nếu người dùng duyệt | Giảng viên không chấp nhận AI rà soát; sprint trễ | 1 đến 4 |

## 2. Quy trình thay đổi yêu cầu

1. Ghi đề nghị vào nhật ký ở mục 3, cột người duyệt để "Chờ duyệt".
2. Liệt kê mã bị ảnh hưởng (BR, FR, UC, SCR, NFR) và tác động đến sprint.
3. Người dùng duyệt trước khi sửa [FSD](analysis/02-fsd.md). Không duyệt thì ghi "Từ chối", giữ nguyên tài liệu.
4. Sau khi duyệt: sửa FSD và tài liệu liên quan, chạy `python scripts/kiem-tra-truy-vet.py`, rồi cập nhật ticket Jira.

## 3. Nhật ký thay đổi

| Ngày | Thay đổi | Lý do | Mã ảnh hưởng | Người duyệt |
|---|---|---|---|---|
| 2026-12-23 | Soạn lại bộ tài liệu phân tích | Zip gốc đã thất lạc | Toàn bộ BR, FR, UC, SCR | Người dùng |
| 2026-12-23 | CH-01: export phiếu mượn dùng quyền `LOAN_CREATE` | Xem được danh sách thì xuất được danh sách | FR-39, SCR-12 | Người dùng |
| 2026-12-23 | CH-02: chặn đặt trước khi thẻ bị khóa, hết hạn hoặc còn nợ phạt | Tránh giữ sách cho người không mượn được | FR-30, SCR-04 | Người dùng |
| 2026-12-23 | CH-03: chặn gia hạn khi thẻ bị khóa, hết hạn hoặc còn nợ phạt | Thống nhất với điều kiện mượn mới | FR-33, SCR-06 | Người dùng |
| 2026-12-23 | CH-04: bắt buộc giá lớn hơn 0 khi thêm, sửa, import sách | Giá bằng 0 thì hỏng, mất không bị phạt | FR-12, FR-18, FR-29, SCR-07 | Người dùng |
| 2026-12-23 | CH-05: đang giữ sách quá hạn thì không được mượn thêm, đặt trước | Hệ thống cũ vẫn cho vì chưa trả nên chưa có khoản phạt | FR-25, FR-26, FR-30, SCR-04, SCR-10 | Người dùng |
| 2026-12-23 | CH-06: bỏ quyền `BOOK_VIEW` khỏi `READER` | Tra cứu sách là công khai; tránh hiện menu quản lý sách | SCR-07, dữ liệu khởi tạo quyền | Người dùng |
| 2026-12-23 | Bỏ yêu cầu GitHub Actions và quy trình Jira cũ khỏi NFR | Dự án không dùng CI/CD | NFR | Người dùng |
| 2026-12-23 | CH-07: gắn tài khoản mới vào hồ sơ độc giả có sẵn khi trùng email đã xác minh | Email độc giả là duy nhất nên không tạo được hồ sơ thứ hai | FR-02, FR-03, FR-21, SCR-05 | Người dùng |
| 2026-12-23 | CH-08: chống tự nâng quyền khi gán vai trò; không tự bỏ vai trò `ADMIN` | Người chỉ có `USER_MANAGE` có thể tự gán `ADMIN` cho mình | FR-08, FR-09, SCR-15 | Người dùng |
| 2026-12-24 | Dùng CI/CD bằng GitHub Actions; thêm các phần nộp vào kế hoạch sprint | Yêu cầu đồ án CMP101 của giảng viên; thay quyết định "không CI/CD" | NFR, kế hoạch sprint | Người dùng |
| 2026-12-24 | Gỡ phần nộp bài khỏi kế hoạch sprint và bản đồ ticket | Repo chỉ chứa code và tài liệu kỹ thuật; Jira chỉ chứa story và task chức năng | Kế hoạch sprint, bản đồ ticket | Người dùng |
| 2026-12-25 | Mở rộng CH-08: không có `ROLE_MANAGE` thì không sửa, khóa, đặt lại mật khẩu người có quyền cao hơn | Người chỉ có `USER_MANAGE` có thể đổi email của `ADMIN` rồi đặt lại mật khẩu để chiếm tài khoản | FR-08, FR-09, UC-07 | Trưởng nhóm, chờ người dùng xác nhận |
