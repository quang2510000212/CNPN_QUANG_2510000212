# 05. Kế hoạch sprint

Mã FR, UC, SCR lấy từ [00-ma-tran-truy-vet.md](00-ma-tran-truy-vet.md); giao diện ở [04-thiet-ke-ui.md](04-thiet-ke-ui.md).

## 1. Tổng quan

4 sprint, mỗi sprint 2 tuần, mỗi lúc chỉ một sprint chạy.

| Sprint | Thời gian | Trọng tâm | FR | Số FR |
|---|---|---|---|---|
| 1 | Tuần 1-2 | Khung chạy được, đăng nhập, phân quyền | FR-01 đến FR-07 | 7 |
| 2 | Tuần 3-4 | Người dùng, nhật ký, sách, độc giả | FR-08 đến FR-16, FR-18 đến FR-21 | 13 |
| 3 | Tuần 5-6 | Mượn, trả, gia hạn, phạt | FR-23 đến FR-29, FR-32 đến FR-36 | 12 |
| 4 | Tuần 7-8 | Đặt trước, báo cáo, thông báo, nghiệm thu, phát hành | FR-17, FR-22, FR-30, FR-31, FR-37 đến FR-41 | 9 |

## 2. Định nghĩa sẵn sàng và xong

**Sẵn sàng (DoR):**
- Story viết "Là..., tôi muốn..., để...", có tiêu chí chấp nhận, mã BR/FR/UC/SCR và link tài liệu.
- Có Task `[FE]`, `[BE]`; thêm `[QA]` nếu liên quan phân quyền, mượn trả, phạt.
- Hợp đồng API đã chốt; ticket FE có link frame Figma.
- Sprint chứa ticket đã được start.

**Xong (DoD):**
- Build, lint, test chạy thật trên máy và đạt. Pipeline GitHub Actions của PR cũng phải đạt.
- Đã review; PR vào `develop` đã merge bằng merge commit; mô tả PR ghi kết quả kiểm tra và phần chưa kiểm chứng.
- Ticket chỉ chuyển Done sau khi merge.
- Lỗi tìm thấy khi review hoặc kiểm thử có ticket Bug, kể cả lỗi sửa ngay trong sprint.

**Mỗi sprint:** đầu sprint chốt mục tiêu; cuối sprint demo, kiểm thử hồi quy, rút kinh nghiệm, báo cáo việc còn dở, rồi hỏi người dùng trước khi đóng sprint và start sprint mới.

## 3. Sprint 1 (Tuần 1-2)

**Mục tiêu:** cả hệ thống chạy bằng một lệnh; đăng nhập được; phân quyền động hoạt động ở cả API và giao diện.

**Việc đầu tiên:** khung BE + FE + `docker compose up -d --build` (PostgreSQL, Keycloak, backend, frontend, máy chủ mail thử). Build Spring Boot bằng JDK 21 (đặt `JAVA_HOME`), chạy `mvn -B verify` và build frontend; cấu hình linter, formatter. Đạt rồi mới giao code tính năng.

| FR | Nội dung | UC | SCR |
|---|---|---|---|
| FR-01 | Đăng nhập, đăng xuất | UC-01 | SCR-01 |
| FR-02 | Đăng ký, đặt lại mật khẩu | UC-02 | SCR-01 |
| FR-03 | Thông tin, quyền của tôi; tạo hồ sơ độc giả | UC-03 | SCR-05 |
| FR-04 | API kiểm tra quyền 401/403 | UC-05 | SCR-16 |
| FR-05 | Giao diện chặn trang, ẩn menu và nút | UC-03 | SCR-05 |
| FR-06 | Quản lý vai trò | UC-04 | SCR-16 |
| FR-07 | Ma trận quyền | UC-05 | SCR-16 |

FR-04 và FR-05 áp dụng cho mọi màn hình.

**Phụ thuộc:** JDK 21 và Docker trên máy; FR-03 cần sẵn bảng độc giả (quản lý đầy đủ ở Sprint 2); FR-02 cần máy chủ mail thử.

**Hoàn thành khi:**
- Máy sạch chạy một lệnh là dùng được.
- Ba tài khoản mẫu (quản trị, thủ thư, độc giả) đăng nhập được, menu đúng theo quyền.
- Đổi ma trận thì lần gọi API kế tiếp áp dụng ngay.
- `[QA]` phân quyền: test 401, 403, không bỏ được `ROLE_MANAGE` của ADMIN.

**Rủi ro:** cấu hình Keycloak và địa chỉ issuer giữa trình duyệt và container; máy mặc định Java 1.8; khung tốn nhiều thời gian hơn dự kiến.

**Demo:** chạy một lệnh, đăng ký, đăng nhập, tạo vai trò mới, đổi quyền và thấy menu, API đổi theo.

## 4. Sprint 2 (Tuần 3-4)

**Mục tiêu:** quản lý được người dùng, kho sách, độc giả; khách tra cứu được sách.

| FR | Nội dung | UC | SCR |
|---|---|---|---|
| FR-08 | Tìm, tạo, sửa người dùng | UC-07 | SCR-15 |
| FR-09 | Khóa, gán vai trò, đặt lại mật khẩu | UC-07 | SCR-15 |
| FR-10 | Nhật ký hoạt động | UC-08 | SCR-18 |
| FR-11 | Thể loại, tác giả, NXB | UC-12 | SCR-08 |
| FR-12 | Đầu sách (giá > 0, CH-04) | UC-13 | SCR-07 |
| FR-13 | Ảnh bìa | UC-13 | SCR-07 |
| FR-14 | Bản sao | UC-14 | SCR-07 |
| FR-15 | Tra cứu sách | UC-09 | SCR-03 |
| FR-16 | Chi tiết và sách tương tự | UC-10 | SCR-04 |
| FR-18 | Import Excel (giá > 0, CH-04) | UC-15 | SCR-07 |
| FR-19 | Export sách | UC-16 | SCR-07 |
| FR-20 | Tìm, xem độc giả | UC-17 | SCR-09 |
| FR-21 | Thêm, sửa, gia hạn, khóa thẻ | UC-17 | SCR-09 |

**Phụ thuộc:**
- Phân quyền của Sprint 1.
- FR-10 phải ghi cả thao tác đổi quyền đã làm ở Sprint 1. Các hành động mượn, trả, thu phạt, đặt trước được bổ sung ở Sprint 3 và 4.
- FR-20 đếm sách đang mượn và khoản phạt: chỉ kiểm được số thật sau Sprint 3.
- FR-12, FR-14 chặn xóa khi có lịch sử mượn hoặc đặt trước: test lại ở Sprint 3 và 4.

**Hoàn thành khi:** đủ FR trên theo tiêu chí chấp nhận; import file có dòng lỗi báo đúng dòng; `[QA]` phân quyền cho SCR-07, SCR-09, SCR-15, SCR-18.

**Rủi ro:** nhiều FR nhất trong 4 sprint; Keycloak Admin API; import Excel; tìm không dấu.

**Demo:** tạo người dùng và gán vai trò, nhập sách từ Excel, thêm bản sao, khách tra cứu, xem nhật ký.

## 5. Sprint 3 (Tuần 5-6)

**Mục tiêu:** chạy trọn vòng mượn, trả, tính phạt, thu phạt; độc giả tự xem và gia hạn.

| FR | Nội dung | UC | SCR |
|---|---|---|---|
| FR-23 | Độc giả cập nhật hồ sơ | UC-18 | SCR-05 |
| FR-24 | Quy định mượn | UC-06 | SCR-17 |
| FR-25 | Kiểm tra điều kiện mượn | UC-19 | SCR-10 |
| FR-26 | Lập phiếu mượn | UC-19 | SCR-10 |
| FR-27 | Tra cứu phiếu và đặt trước | UC-29 | SCR-12 |
| FR-28 | Tra lượt mượn theo mã vạch | UC-20 | SCR-11 |
| FR-29 | Trả sách, tính phạt | UC-20 | SCR-11 |
| FR-32 | Sách, lịch sử, phạt của tôi | UC-23 | SCR-06 |
| FR-33 | Gia hạn (chặn theo CH-03) | UC-22 | SCR-06 |
| FR-34 | Danh sách khoản phạt | UC-24 | SCR-13 |
| FR-35 | Thu tiền phạt | UC-24 | SCR-13 |
| FR-36 | Biên nhận PDF | UC-24 | SCR-13 |

**Phụ thuộc:**
- Sách, bản sao, độc giả của Sprint 2.
- FR-33 có điều kiện "không ai đang chờ đặt trước". Nhánh này chỉ hoàn thiện và test được khi có FR-30, FR-31 ở Sprint 4.
- FR-26 có nhánh mượn bản đang giữ cho đúng người đặt; FR-29 có nhánh chuyển sách cho người đầu hàng đợi. Cả hai chỉ hoàn thiện và test được ở Sprint 4.
- FR-27 phần danh sách đặt trước chưa có dữ liệu thật cho đến Sprint 4.
- Ở Sprint 3, các nhánh trên ghi "chưa kiểm chứng" trong PR, không báo là xong phần đó.

**Hoàn thành khi:** vòng mượn, trả, phạt, thu chạy được từ giao diện; `[QA]` mượn trả (điều kiện mượn, giới hạn số sách, gia hạn, CH-03) và phạt (trễ, hư hỏng, mất, không thu hai lần).

**Rủi ro:** tính ngày trễ và múi giờ; hai thủ thư cùng cho mượn một bản sao; quên nhánh đặt trước.

**Demo:** lập phiếu bằng mã vạch, trả trễ và hư hỏng, thu phạt, in biên nhận, độc giả gia hạn.

## 6. Sprint 4 (Tuần 7-8)

**Mục tiêu:** hoàn tất chức năng còn lại ở tuần 7; kiểm thử, nghiệm thu, phát hành ở tuần 8.

### Tuần 7: chức năng

| FR | Nội dung | UC | SCR |
|---|---|---|---|
| FR-17 | Gợi ý sách | UC-11 | SCR-02 |
| FR-22 | Export độc giả | UC-17 | SCR-09 |
| FR-30 | Đặt trước, xem, hủy (chặn theo CH-02) | UC-21 | SCR-04, SCR-06 |
| FR-31 | Hàng đợi, hết hạn giữ sách | UC-30 | SCR-12 |
| FR-37 | Dashboard | UC-25 | SCR-14 |
| FR-38 | Báo cáo PDF, Excel | UC-26 | SCR-14 |
| FR-39 | Export phiếu mượn (CH-01) | UC-29 | SCR-12 |
| FR-40 | Thông báo trong ứng dụng | UC-27 | SCR-05 |
| FR-41 | Nhắc hạn tự động | UC-28 | SCR-05 |

**Việc bổ sung bắt buộc (làm cùng FR-30, FR-31):**
- Hoàn thiện nhánh đặt trước trong FR-26, FR-29 và điều kiện chặn gia hạn trong FR-33.
- Test hồi quy mượn, trả, gia hạn, phạt, gồm: trả sách có người chờ, mượn bản đang giữ, gia hạn khi có người chờ, hết hạn giữ.

**Phụ thuộc:** FR-37, FR-38 cần dữ liệu mượn và phạt của Sprint 3; FR-41 cần FR-40 và máy chủ mail; thông báo "sách đã sẵn sàng" nối FR-31 với FR-40.

**Đề xuất thứ tự cắt nếu trễ:** 1) FR-17, 2) FR-22, 3) FR-39. Đây chỉ là đề xuất; chỉ cắt khi người dùng duyệt.

### Tuần 8: Giai đoạn 4 và 5

- **Giai đoạn 4:** test tích hợp và đầu cuối; test phân quyền từng vai trò (401/403); kiểm tra yêu cầu phi chức năng; người dùng nghiệm thu (UAT); sửa lỗi bằng ticket Bug.
- **Giai đoạn 5:** PR `develop` vào `main` (hỏi người dùng trước khi merge), tag `v1.0.0`, hướng dẫn cài đặt và sử dụng, sao lưu dữ liệu, demo.

**Hoàn thành khi:** hồi quy đạt; không còn lỗi nghiêm trọng; người dùng nghiệm thu; chạy một lệnh trên máy sạch; đủ tài liệu bàn giao.

**Rủi ro:** tuần 7 quá tải (9 FR cộng việc bổ sung); test job hẹn giờ; lỗi phát hiện ở tuần 8 không kịp sửa.

**Demo:** đặt trước và nhận sách, nhắc hạn, dashboard, xuất báo cáo, toàn bộ luồng chính theo ba vai trò.
