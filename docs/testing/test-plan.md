# Kế hoạch kiểm thử

Kiểm gì, bằng gì, khi nào đạt. Yêu cầu ở [FSD](../analysis/02-fsd.md), mã ở [00](../analysis/00-ma-tran-truy-vet.md), lịch ở [kế hoạch sprint](../analysis/05-ke-hoach-sprint.md), cách viết test ở [chuẩn code, mục 6](../coding-standards.md). Kết quả chạy ghi ở [test case](test-cases.md).

## 1. Phạm vi

**Trong phạm vi:** FR-01 đến FR-41, NFR-01 đến NFR-15, cấu hình realm và cách hệ thống dùng Keycloak, migration Flyway, chạy bằng Docker Compose.

**Ngoài phạm vi:** test bản thân Keycloak và PostgreSQL; test tải ngoài NFR-07; kiểm thử xâm nhập chuyên sâu; thanh toán trực tuyến (FR-35 chỉ thu tiền mặt).

## 2. Loại test và công cụ

| Loại | Công cụ | Nội dung |
|---|---|---|
| BE unit | JUnit 5, Mockito, AssertJ | Quy tắc nghiệp vụ ở service |
| BE tích hợp | Spring Boot Test, Testcontainers PostgreSQL 16 (cần Docker đang chạy) | API, giao dịch, hai yêu cầu đồng thời, Flyway |
| Phân quyền API | Test sinh theo [ma trận quyền](../permission-matrix.md) | Mỗi API × từng vai trò và khách |
| FE | Vitest, React Testing Library | Chặn trang, ẩn menu và nút, form, trạng thái tải, rỗng, lỗi |
| Đầu cuối | Playwright (Sprint 4) | Luồng chính của ba vai trò |
| Hiệu năng | Script đo | NFR-07: 30 lần gọi, 10.000 đầu sách |
| Kiểm tra tay | Danh sách kiểm | Trang Keycloak, giao diện, email, file PDF và Excel |

Chạy toàn bộ test liên quan trên máy trước khi tạo PR. Pipeline GitHub Actions (`CQ2-198`, chưa có) chạy lại kiểm thử đơn vị, kiểm thử API và test frontend cho mỗi PR.

## 3. Mã test case

`TC-<số FR>-<thứ tự>`, ví dụ `TC-29-01` là test case đầu tiên của FR-29. Chuỗi truy vết: BR ← FR → UC → SCR → TC (TC gắn theo FR). Test case chi tiết viết từng sprint ở [`test-cases.md`](test-cases.md).

## 4. Trọng tâm rủi ro cao

Ví dụ dùng quy định mặc định: `loanDays` 14, `finePerDay` 5.000, `damageFineRate` 0,5, `lostFineRate` 1,0.

| Trọng tâm | FR | Phải chứng minh |
|---|---|---|
| Phân quyền | FR-04, FR-05, FR-07 | Không token: 401; thiếu quyền: 403; đúng quyền: thành công, cho từng vai trò. Đổi ma trận có hiệu lực ở lần gọi kế tiếp. Không bỏ được `ROLE_MANAGE` của `ADMIN` (400) |
| Dữ liệu riêng | FR-23, FR-30, FR-32, FR-33, FR-40 | Độc giả A không đọc, sửa được dữ liệu của B; gia hạn lượt mượn của B trả 404 |
| Mượn | FR-25, FR-26 | Trả đủ mọi lý do từ chối cùng lúc (khóa, hết hạn, còn phạt, giữ sách quá hạn, đạt tối đa). Sinh viên đang mượn 4, mượn thêm 2: bị từ chối; thêm 1: được. Hai thủ thư cùng mượn một bản sao: đúng một người thành công, không có phiếu dở dang |
| Trả và phạt | FR-29, FR-35 | Mượn 2027-01-04, hạn 2027-01-18. Trả đúng hạn: 0 đồng, không tạo khoản. Trả 2027-01-21: 15.000. Trễ 3 ngày và hỏng, giá 100.000: hai khoản 15.000 và 50.000. Hỏng, giá 75.001: 37.501 (làm tròn nửa lên). Mất đúng hạn: 100.000. Trả lần hai bị từ chối. Thu một khoản hai lần: lần sau 409 |
| Đặt trước | FR-30, FR-31 | Chỉ đặt khi hết bản sẵn sàng; hàng đợi theo thời điểm đặt; hủy hoặc hết hạn giữ (`holdDays` 3) chuyển người kế. Thẻ khóa, hết hạn, còn phạt bị chặn (CH-02); đang giữ sách quá hạn bị chặn (CH-05). Thẻ mất hợp lệ sau khi đặt: vẫn giữ chỗ nhưng không mượn được |
| Gia hạn | FR-33 | Hạn 2027-01-18 thành 2027-02-01. Từ chối lần hai (`maxRenewals` 1), khi đã quá hạn, đã trả, có người chờ, thẻ không hợp lệ (CH-03) |

## 5. Yêu cầu phi chức năng

| NFR | Cách kiểm | Sprint |
|---|---|---|
| NFR-01, NFR-02, NFR-03 | Xem cấu hình realm; đăng nhập thử; nhập sai 5 lần | 1 |
| NFR-04 | Test phân quyền tự động | 1 đến 4 |
| NFR-05 | Test tự động hai độc giả | 3, 4 |
| NFR-06 | Xem diff trước khi merge | Mọi PR |
| NFR-07 | Script đo; đạt khi ít nhất 29/30 lần dưới 1 giây | 2, đo lại ở Giai đoạn 4 |
| NFR-08, NFR-09 | Kiểm tay ở 1440 px và 375 px (SCR-01 đến SCR-06); ba trạng thái | 1 đến 4 |
| NFR-10 | Test tích hợp đồng thời và hoàn tác giao dịch | 3, 4 |
| NFR-11 | Khởi tạo từ CSDL trống | 1 đến 4 |
| NFR-12 | Báo cáo JaCoCo: lớp service ≥ 70% | 1 đến 4 |
| NFR-13 | `docker compose up -d --build` trên máy sạch | 1, Giai đoạn 4 |
| NFR-14 | Đăng nhập ba tài khoản demo | 1 |
| NFR-15 | Mở Swagger, đối chiếu [hợp đồng API](../api-contract.md) | 1 đến 4 |

## 6. Kiểm theo sprint

| Sprint | Kiểm mới | Phải kiểm lại sau |
|---|---|---|
| 1 | FR-01 đến FR-07 | Phân quyền cho mỗi API mới ở Sprint 2, 3, 4; FR-10 ghi việc đổi quyền (Sprint 2) |
| 2 | FR-08 đến FR-16, FR-18 đến FR-21 | FR-12, FR-14 chặn xóa khi có lịch sử mượn (Sprint 3), đặt trước (Sprint 4); số đếm của FR-20 (Sprint 3); FR-10 thêm hành động mới (Sprint 3, 4) |
| 3 | FR-23 đến FR-29, FR-32 đến FR-36 | Nhánh đặt trước của FR-26, FR-29, FR-33 và danh sách của FR-27: ghi "chưa kiểm chứng", test ở Sprint 4 |
| 4 | FR-17, FR-22, FR-30, FR-31, FR-37 đến FR-41 | Hồi quy mượn, trả, gia hạn, phạt; FR-14 thêm bản sao khi có người chờ |

## 7. Tiêu chí vào, ra

| Mốc | Vào | Ra |
|---|---|---|
| Sprint 1 | JDK 21 và Docker chạy được; hợp đồng API đã chốt | Một lệnh chạy được; test 401, 403 đạt |
| Sprint 2 | Sprint 1 đã merge | Import báo đúng dòng lỗi; phân quyền SCR-07, SCR-09, SCR-15, SCR-18 đạt |
| Sprint 3 | Có sách, bản sao, độc giả mẫu | Vòng mượn, trả, phạt, thu chạy từ giao diện |
| Sprint 4 | Sprint 3 đã merge; máy chủ mail thử chạy | Đủ FR của sprint; hồi quy đạt |
| Giai đoạn 4 | Sprint 4 xong chức năng, có dữ liệu demo | Đầu cuối, phân quyền, NFR đạt; không còn lỗi nghiêm trọng; người dùng nghiệm thu |

Tiêu chí ra chung cho mỗi sprint: build, lint, test đạt; độ phủ service ≥ 70%; không còn lỗi nghiêm trọng, lỗi nặng còn lại được người dùng đồng ý hoãn.

**Phân loại lỗi:**

- **Nghiêm trọng:** vượt quyền, lộ dữ liệu người khác, mất hoặc sai dữ liệu, sai tiền phạt, không khởi động hoặc không đăng nhập được. Sửa trước khi merge.
- **Nặng:** một chức năng sai so với FR, không có cách làm thay. Sửa trong sprint.
- **Nhẹ:** lỗi trình bày, câu chữ, có cách làm thay. Đưa vào backlog.

## 8. Dữ liệu test và thời gian

- Mỗi test tự tạo dữ liệu, không phụ thuộc thứ tự chạy. Chỉ dùng dữ liệu giả.
- Tối thiểu: ba vai trò, hai độc giả (sinh viên, giảng viên), thẻ hợp lệ, khóa, hết hạn, còn phạt; sách có một và nhiều bản sao; 10.000 đầu sách sinh bằng script cho NFR-07.
- Code lấy ngày giờ qua `Clock` tiêm được, múi giờ Asia/Ho_Chi_Minh; test cố định `Clock`, không dùng giờ máy.
- Kiểm ranh giới ngày (23:59 và 00:00 giờ Việt Nam) và gọi trực tiếp job của FR-31 (00:05), FR-41 (07:00, chạy lại không gửi trùng).

## 9. Báo cáo

Mô tả PR và báo cáo cuối sprint ghi: lệnh đã chạy, số test chạy, đạt, lỗi, bỏ qua (kèm lý do), độ phủ đo được, phần chưa kiểm chứng. Không chạy được thì ghi "chưa chạy". Mọi lỗi tìm thấy từ Sprint 2 ghi thành ticket Bug, kể cả lỗi sửa ngay.
