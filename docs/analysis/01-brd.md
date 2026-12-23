# 01. Tài liệu yêu cầu nghiệp vụ (BRD)

Đề tài LV23-038: Website hỗ trợ hệ thống phân quyền vai trò trong thư viện.

Mã BR, FR, UC, SCR lấy từ [ma trận truy vết](00-ma-tran-truy-vet.md). Tài liệu liên quan: [use case](03-use-case.md).

> **Lưu ý:** chưa có số liệu khảo sát thật. Hiện trạng và vấn đề dưới đây là **giả định cần xác nhận với thư viện**.

## 1. Bối cảnh và vấn đề

Đối tượng là thư viện trường, phục vụ sinh viên và giảng viên. Mỗi đầu sách có một hoặc nhiều bản sao vật lý, mỗi bản sao có mã vạch và vị trí kệ. Độc giả có thẻ thư viện với mã thẻ và hạn thẻ.

Giả định quy trình hiện tại chủ yếu làm thủ công bằng sổ sách hoặc bảng tính:

| Vấn đề (giả định) | Hậu quả |
|---|---|
| Độc giả không biết sách còn hay hết trước khi đến | Mất công đi lại |
| Điều kiện mượn được kiểm tra bằng tay | Dễ cho mượn sai quy định |
| Tiền phạt tính tay | Sai số tiền, dễ tranh cãi |
| Không có hàng đợi đặt trước chính thức | Người đã hẹn mất lượt |
| Gia hạn phải đến trực tiếp, nhắc hạn không đều | Nhiều sách quá hạn |
| Không phân tách quyền, không ghi ai làm gì | Khó truy vết sai sót |
| Thống kê làm tay cuối kỳ | Tốn công, số liệu chậm |

## 2. Mục tiêu

1. Số hóa việc quản lý sách, độc giả, mượn, trả, phạt, đặt trước và gia hạn.
2. Phân quyền theo vai trò: Admin đổi quyền trên giao diện, không sửa mã.
3. Ghi lại các thao tác quan trọng để truy vết.
4. Cho độc giả tự tra cứu và tự theo dõi việc mượn sách trực tuyến.
5. Cung cấp số liệu, báo cáo và nhắc hạn tự động.

## 3. Các bên liên quan và actor

| Bên liên quan | Mối quan tâm |
|---|---|
| Ban quản lý thư viện | Quy định được áp dụng đúng, có báo cáo |
| Thủ thư | Thao tác tại quầy nhanh, ít sai |
| Độc giả (sinh viên, giảng viên) | Tra cứu, đặt trước, gia hạn thuận tiện |
| Quản trị hệ thống | Quản lý tài khoản và phân quyền an toàn |
| Giảng viên hướng dẫn, nhóm thực hiện | Tài liệu đầy đủ, hệ thống chạy được để nghiệm thu |

| Actor | Vai trò Keycloak | Mô tả |
|---|---|---|
| Khách | Không (chưa đăng nhập) | Tra cứu sách, đăng ký tài khoản |
| Độc giả | `READER` (mặc định khi đăng ký) | Đặt trước, gia hạn, xem sách mượn và phạt |
| Thủ thư | `LIBRARIAN` | Quản lý sách, độc giả, mượn trả, thu phạt, báo cáo |
| Admin | `ADMIN` | Quản lý người dùng, vai trò, quyền, quy định, nhật ký |
| Bộ lập lịch | Không | Nhắc hạn, xử lý đặt trước hết hạn giữ |
| Keycloak (hệ thống ngoài) | Không | Xác thực, quản lý tài khoản và vai trò |
| Máy chủ email (hệ thống ngoài) | Không | Gửi email nhắc hạn và đặt lại mật khẩu |

Một người dùng có thể có nhiều vai trò. Quyền là hợp quyền của các vai trò. Admin có thể tạo thêm vai trò mới.

## 4. Phạm vi

### 4.1 Trong phạm vi

- Đăng nhập, đăng ký, quên mật khẩu; phân quyền, quản lý người dùng; nhật ký hoạt động.
- Danh mục, đầu sách, ảnh bìa, bản sao; tra cứu công khai; gợi ý sách; import và export Excel.
- Hồ sơ độc giả và thẻ thư viện.
- Quy định mượn cấu hình được; mượn, trả, phạt, biên nhận PDF; đặt trước; gia hạn.
- Dashboard, báo cáo PDF và Excel; thông báo trong ứng dụng; nhắc hạn qua email.

### 4.2 Ngoài phạm vi

- Thanh toán tiền phạt trực tuyến (thu tại quầy, hệ thống chỉ ghi nhận).
- Sách điện tử, đọc hoặc tải sách trực tuyến.
- Mượn liên thư viện, mua sắm và thanh lý sách.
- Ứng dụng di động riêng (chỉ website, một số màn hình có bản 375 px).
- Tích hợp máy quét, in nhãn mã vạch (đầu đọc giả lập bàn phím vẫn dùng được).
- Đồng bộ với hệ thống quản lý đào tạo của trường.
- Gợi ý sách bằng học máy (chỉ theo thể loại, tác giả và độ phổ biến).
- Giao diện đa ngôn ngữ.

## 5. Yêu cầu nghiệp vụ

Cột "Tiêu chí thành công" là mục tiêu nghiệm thu đề xuất, chưa phải số đo từ thư viện.

| Mã | Yêu cầu nghiệp vụ | Vấn đề giải quyết | Tiêu chí thành công |
|---|---|---|---|
| BR-01 | Người dùng có một tài khoản để đăng nhập an toàn, tự đăng ký và tự lấy lại mật khẩu | Không có tài khoản riêng | Đăng ký, đăng nhập, đặt lại mật khẩu chạy được mà không cần Admin hỗ trợ |
| BR-02 | Quyền gắn với vai trò; Admin đổi được quyền mà không cần sửa mã nguồn | Không phân tách quyền | Đổi ma trận quyền có hiệu lực ở lần gọi API kế tiếp; 100% API nghiệp vụ không công khai trả 401 hoặc 403 đúng |
| BR-03 | Admin quản lý tài khoản người dùng: tạo, khóa, gán vai trò | Dùng chung tài khoản hoặc sổ | Tài khoản bị khóa không đăng nhập được |
| BR-04 | Biết được ai đã làm gì, lúc nào | Không truy vết được | Mọi thao tác ghi dữ liệu quan trọng có người làm, hành động, đối tượng, thời điểm |
| BR-05 | Kho sách được quản lý đến từng bản sao có mã vạch | Không biết tình trạng từng cuốn | 100% bản sao có mã vạch duy nhất và một trạng thái |
| BR-06 | Ai cũng tra cứu được sách và biết sách còn hay hết trước khi đến thư viện | Mất công đi lại | Khách thấy số bản sẵn sàng; tra cứu dưới 1 giây với 10.000 đầu sách |
| BR-07 | Độc giả được gợi ý sách phù hợp | Khó chọn sách | Danh sách gợi ý không chứa sách độc giả đã mượn |
| BR-08 | Nhập và xuất dữ liệu hàng loạt bằng Excel | Nhập tay tốn công | Import file mẫu báo lỗi theo từng dòng; file export mở được bằng Excel |
| BR-09 | Hồ sơ và thẻ độc giả được quản lý tập trung | Thông tin rải rác | Mỗi độc giả một mã thẻ duy nhất, có hạn và trạng thái khóa |
| BR-10 | Chỉ cho mượn khi đủ điều kiện, theo quy định cấu hình được | Cho mượn sai quy định | 100% trường hợp vi phạm điều kiện bị từ chối kèm lý do |
| BR-11 | Tiền phạt được tính thống nhất, thu có ghi nhận và biên nhận | Tính tay sai lệch | Số tiền khớp công thức; mỗi khoản chỉ thu một lần và in được biên nhận |
| BR-12 | Độc giả tự theo dõi sách mượn, đặt trước và gia hạn trực tuyến | Phải đến thư viện | Làm được cả ba việc trên màn hình 375 px |
| BR-13 | Có số liệu và báo cáo theo kỳ để quản lý thư viện | Thống kê tay, chậm | Xuất được PDF và Excel cho kỳ chọn |
| BR-14 | Độc giả được nhắc hạn trả tự động | Quên hạn trả | Có thông báo và email trước hạn 2 ngày và ngày đầu quá hạn, không cần thao tác tay |

## 6. Quy định mượn trả mặc định

Giá trị mặc định kế thừa từ hệ thống cũ, **cần xác nhận với thư viện**. Admin đổi được trên màn hình SCR-17.

| Tham số | Ý nghĩa | Mặc định |
|---|---|---|
| `loanDays` | Thời hạn mượn, cũng là số ngày cộng thêm khi gia hạn | 14 ngày |
| `maxBooksStudent` | Số sách tối đa của sinh viên | 5 cuốn |
| `maxBooksLecturer` | Số sách tối đa của giảng viên | 10 cuốn |
| `finePerDay` | Phạt trả trễ, mỗi cuốn | 5.000 VND/ngày |
| `damageFineRate` | Phạt làm hỏng, theo giá sách | 50% |
| `lostFineRate` | Phạt làm mất, theo giá sách | 100% |
| `holdDays` | Số ngày giữ sách cho người đặt trước | 3 ngày |
| `maxRenewals` | Số lần gia hạn tối đa | 1 lần |

Quy tắc đã chốt:

- Không được mượn khi thẻ bị khóa, hết hạn, còn khoản phạt chưa đóng, đang giữ sách quá hạn hoặc vượt số sách tối đa.
- Không được đặt trước khi thẻ bị khóa, hết hạn, còn khoản phạt chưa đóng hoặc đang giữ sách quá hạn. Đạt số sách tối đa vẫn được đặt trước.
- Không được gia hạn khi thẻ bị khóa, hết hạn, còn khoản phạt chưa đóng, sách quá hạn, hết số lần hoặc có người đặt trước.
- Trả trễ kèm hỏng hoặc mất thì tạo cả hai khoản phạt.
- Giá sách bắt buộc lớn hơn 0.

## 7. Giả định và ràng buộc

**Giả định (cần xác nhận)**

- Thư viện thu phạt bằng tiền mặt tại quầy.
- Mỗi độc giả thuộc một trong hai loại: sinh viên hoặc giảng viên.
- Thủ thư có máy tính và kết nối được tới hệ thống; độc giả dùng trình duyệt hiện đại.
- Có máy chủ SMTP để gửi email khi vận hành thật.

**Ràng buộc**

- React (Vite, Ant Design), Spring Boot 3 (Java 21, Maven), PostgreSQL 16 và Flyway, Keycloak 26 (OIDC Authorization Code + PKCE).
- Toàn hệ thống chạy được bằng một lệnh `docker compose up -d --build`.
- Giao diện và thông báo lỗi bằng tiếng Việt; tiền là số nguyên VND; lịch chạy theo giờ Việt Nam.
