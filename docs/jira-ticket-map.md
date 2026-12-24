# Bản đồ ticket Jira

Tra số ticket ở đây, không suy đoán. Nguồn: đọc lại từ Jira `CQ2` ngày 2026-12-23. Trạng thái ticket xem trên Jira, file này không ghi.

Tổng: 211 ticket, gồm 7 Epic, 41 Story, 123 Task, 40 Sub-task.

- Story và Task cùng nằm dưới Epic; Task nối với Story bằng liên kết "relates to".
- Số trong ngoặc là Sub-task của Task đó, ví dụ (41, 42) là `CQ2-41`, `CQ2-42`.
- Một ticket `[QA]` có thể kiểm cho nhiều FR.
- Tạo thêm hoặc đổi ticket thì sửa file này trong cùng PR.

## 1. Epic

| Epic | Nội dung | FR |
|---|---|---|
| [CQ2-2](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-2) | Xác thực và phân quyền | FR-01 đến FR-07 |
| [CQ2-13](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-13) | Người dùng và nhật ký | FR-08 đến FR-10 |
| [CQ2-16](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-16) | Kho sách và tra cứu | FR-11 đến FR-19 |
| [CQ2-14](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-14) | Độc giả | FR-20 đến FR-23 |
| [CQ2-15](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-15) | Mượn trả, đặt trước và phạt | FR-24 đến FR-36 |
| [CQ2-17](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-17) | Báo cáo và thông báo | FR-37 đến FR-41 |
| [CQ2-18](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-18) | Nền tảng, nghiệm thu và phát hành | Không gắn FR |

## 2. Theo FR

| FR | Sprint | Điểm | Story | BE | FE | QA |
|---|---|---|---|---|---|---|
| FR-01 | 1 | 3 | [CQ2-19](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-19) | [CQ2-25](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-25) | [CQ2-26](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-26) | - |
| FR-02 | 1 | 3 | [CQ2-20](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-20) | [CQ2-27](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-27) | [CQ2-28](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-28) | - |
| FR-03 | 1 | 5 | [CQ2-21](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-21) | [CQ2-29](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-29) (41, 42) | [CQ2-30](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-30) | [CQ2-31](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-31) |
| FR-04 | 1 | 5 | [CQ2-22](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-22) | [CQ2-32](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-32) (43, 44) | [CQ2-33](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-33) | [CQ2-34](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-34) |
| FR-05 | 1 | 5 | [CQ2-23](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-23) | [CQ2-35](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-35) | [CQ2-36](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-36) (45, 46) | [CQ2-37](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-37) |
| FR-06 | 1 | 5 | [CQ2-24](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-24) | [CQ2-38](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-38) (47, 48) | [CQ2-39](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-39) | [CQ2-40](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-40) |
| FR-07 | 1 | 8 | [CQ2-3](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-3) | [CQ2-4](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-4) (7, 8) | [CQ2-5](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-5) (9, 10) | [CQ2-6](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-6) (11, 12) |
| FR-08 | 2 | 5 | [CQ2-49](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-49) | [CQ2-61](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-61) (88, 89) | [CQ2-62](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-62) | [CQ2-65](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-65) |
| FR-09 | 2 | 5 | [CQ2-50](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-50) | [CQ2-63](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-63) | [CQ2-64](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-64) | [CQ2-65](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-65) |
| FR-10 | 2 | 5 | [CQ2-51](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-51) | [CQ2-66](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-66) (90, 91) | [CQ2-67](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-67) | [CQ2-68](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-68) |
| FR-11 | 2 | 3 | [CQ2-52](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-52) | [CQ2-69](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-69) | [CQ2-70](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-70) | - |
| FR-12 | 2 | 5 | [CQ2-53](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-53) | [CQ2-71](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-71) | [CQ2-72](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-72) (92, 93) | [CQ2-73](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-73) |
| FR-13 | 2 | 3 | [CQ2-54](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-54) | [CQ2-74](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-74) | [CQ2-75](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-75) | - |
| FR-14 | 2 | 3 | [CQ2-55](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-55) | [CQ2-76](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-76) | [CQ2-77](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-77) | - |
| FR-15 | 2 | 5 | [CQ2-56](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-56) | [CQ2-78](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-78) (94, 95) | [CQ2-79](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-79) (96, 97) | - |
| FR-16 | 2 | 3 | [CQ2-57](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-57) | [CQ2-80](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-80) | [CQ2-81](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-81) | - |
| FR-17 | 4 | 5 | [CQ2-58](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-58) | [CQ2-82](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-82) | [CQ2-83](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-83) | - |
| FR-18 | 2 | 8 | [CQ2-59](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-59) | [CQ2-84](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-84) (98, 99) | [CQ2-85](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-85) | - |
| FR-19 | 2 | 2 | [CQ2-60](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-60) | [CQ2-86](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-86) | [CQ2-87](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-87) | - |
| FR-20 | 2 | 3 | [CQ2-100](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-100) | [CQ2-117](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-117) | [CQ2-118](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-118) | [CQ2-121](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-121) |
| FR-21 | 2 | 5 | [CQ2-101](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-101) | [CQ2-119](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-119) | [CQ2-120](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-120) | [CQ2-121](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-121) |
| FR-22 | 4 | 2 | [CQ2-102](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-102) | [CQ2-122](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-122) | [CQ2-123](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-123) | - |
| FR-23 | 3 | 2 | [CQ2-103](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-103) | [CQ2-124](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-124) | [CQ2-125](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-125) | [CQ2-147](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-147) |
| FR-24 | 3 | 3 | [CQ2-104](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-104) | [CQ2-126](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-126) | [CQ2-127](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-127) | [CQ2-132](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-132) |
| FR-25 | 3 | 3 | [CQ2-105](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-105) | [CQ2-128](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-128) | [CQ2-129](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-129) | [CQ2-132](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-132) |
| FR-26 | 3 | 8 | [CQ2-106](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-106) | [CQ2-130](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-130) (159, 160) | [CQ2-131](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-131) | [CQ2-132](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-132) |
| FR-27 | 3 | 3 | [CQ2-107](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-107) | [CQ2-133](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-133) | [CQ2-134](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-134) | - |
| FR-28 | 3 | 2 | [CQ2-108](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-108) | [CQ2-135](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-135) | [CQ2-136](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-136) | [CQ2-139](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-139) |
| FR-29 | 3 | 8 | [CQ2-109](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-109) | [CQ2-137](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-137) (161, 162) | [CQ2-138](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-138) | [CQ2-139](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-139) |
| FR-30 | 4 | 5 | [CQ2-110](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-110) | [CQ2-140](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-140) | [CQ2-141](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-141) | [CQ2-142](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-142) |
| FR-31 | 4 | 8 | [CQ2-111](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-111) | [CQ2-143](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-143) (163, 164) | [CQ2-144](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-144) | [CQ2-142](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-142) |
| FR-32 | 3 | 3 | [CQ2-112](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-112) | [CQ2-145](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-145) | [CQ2-146](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-146) | [CQ2-147](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-147) |
| FR-33 | 3 | 3 | [CQ2-113](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-113) | [CQ2-148](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-148) | [CQ2-149](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-149) | [CQ2-147](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-147) |
| FR-34 | 3 | 2 | [CQ2-114](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-114) | [CQ2-150](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-150) | [CQ2-151](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-151) | [CQ2-154](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-154) |
| FR-35 | 3 | 3 | [CQ2-115](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-115) | [CQ2-152](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-152) | [CQ2-153](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-153) | [CQ2-154](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-154) |
| FR-36 | 3 | 3 | [CQ2-116](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-116) | [CQ2-155](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-155) | [CQ2-156](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-156) | [CQ2-154](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-154) |
| FR-37 | 4 | 5 | [CQ2-168](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-168) | [CQ2-181](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-181) | [CQ2-182](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-182) | [CQ2-191](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-191) |
| FR-38 | 4 | 5 | [CQ2-169](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-169) | [CQ2-183](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-183) | [CQ2-184](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-184) | [CQ2-191](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-191) |
| FR-39 | 4 | 2 | [CQ2-170](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-170) | [CQ2-185](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-185) | [CQ2-186](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-186) | [CQ2-191](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-191) |
| FR-40 | 4 | 3 | [CQ2-171](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-171) | [CQ2-187](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-187) | [CQ2-188](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-188) | [CQ2-191](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-191) |
| FR-41 | 4 | 5 | [CQ2-172](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-172) | [CQ2-189](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-189) | [CQ2-190](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-190) | [CQ2-191](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-191) |

**Bổ sung bắt buộc ở Sprint 4** cho phần đặt trước để lại từ Sprint 3:

| Ticket | Nội dung | Story liên quan |
|---|---|---|
| [CQ2-157](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-157) (165, 166, 167) | [BE] Bổ sung nhánh đặt trước cho mượn, trả, gia hạn (FR-26, FR-29, FR-33) | FR-26, FR-29, FR-33 |
| [CQ2-158](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-158) | [QA] Hồi quy mượn, trả, gia hạn, phạt sau khi có đặt trước | FR-26, FR-27, FR-29, FR-33 |

## 3. Nền tảng, nghiệm thu, phát hành

| Ticket | Nội dung | Sprint |
|---|---|---|
| [CQ2-1](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-1) | Tài liệu và thiết kế Giai đoạn 1 | - |
| [CQ2-173](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-173) | [BE] Khung backend Spring Boot 3, JDK 21, Flyway | 1 |
| [CQ2-174](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-174) | [FE] Khung frontend React, Vite, Ant Design | 1 |
| [CQ2-175](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-175) (192, 193) | Docker Compose chạy cả hệ thống bằng một lệnh | 1 |
| [CQ2-176](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-176) (194, 195, 196) | [QA] Kiểm thử hệ thống: đầu cuối, phân quyền, phi chức năng | 4 |
| [CQ2-177](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-177) | Nghiệm thu với người dùng (UAT) | 4 |
| [CQ2-178](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-178) | Phát hành v1.0.0, hướng dẫn cài đặt, sử dụng và sao lưu | 4 |
| [CQ2-179](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-179) | Báo cáo đồ án, slide và kịch bản demo | 4 |
| [CQ2-180](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-180) | Giai đoạn 2: bản đồ ticket Jira và quy trình đóng góp | - |
| [CQ2-197](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-197) | Tách file quy tắc làm việc khỏi repo code | - |
| [CQ2-198](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-198) | CI/CD bằng GitHub Actions theo yêu cầu CMP101 | 1 |
| [CQ2-199](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-199) | Nhật ký và khai báo sử dụng AI theo mẫu CMP101 | 1 |
| [CQ2-200](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-200) | Báo cáo: bảng phân công và mục 1.3 Cách làm việc | 1 |
| [CQ2-201](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-201) | Báo cáo Chương 1: hiện trạng và yêu cầu (mục 1.1, 1.2) | 2 |
| [CQ2-202](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-202) | Báo cáo Chương 2: sơ đồ luồng dữ liệu DFD (mục 2.1, 2.2) | 2 |
| [CQ2-203](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-203) | Báo cáo Chương 2: mô hình UML và bảng truy vết (mục 2.3, 2.4) | 2 |
| [CQ2-204](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-204) | Báo cáo Chương 3: thiết kế kiến trúc và dữ liệu (mục 3.1, 3.2) | 2 |
| [CQ2-205](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-205) | Báo cáo Chương 3: thiết kế giao diện và xử lý (mục 3.3, 3.4) | 2 |
| [CQ2-206](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-206) | Báo cáo Chương 4: cài đặt và thử nghiệm (mục 4.1, 4.2) | 3 |
| [CQ2-207](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-207) | [QA] Test khóa hành vi và thử đột biến | 3 |
| [CQ2-208](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-208) | Báo cáo Chương 4: phát hành và bảo trì (mục 4.3) | 4 |
| [CQ2-209](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-209) | Báo cáo Chương 5, tài liệu tham khảo và phụ lục | 4 |
| [CQ2-210](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-210) | Video demo sản phẩm và video hướng dẫn cài đặt | 4 |
| [CQ2-211](https://hutech-team-zrrxvogn.atlassian.net/browse/CQ2-211) | Đóng gói bài nộp và tập vấn đáp | 4 |

## 4. Tổng theo sprint

| Sprint | Story | Task | Điểm story |
|---|---|---|---|
| 1 | 7 | 25 | 34 |
| 2 | 13 | 35 | 55 |
| 3 | 12 | 30 | 43 |
| 4 | 9 | 30 | 40 |

Sprint 1 còn 8 điểm đặt ở ba Task khung (`CQ2-173`, `CQ2-174`, `CQ2-175`). `CQ2-198` đến `CQ2-211`, các ticket nghiệm thu, phát hành và hai ticket bổ sung của Sprint 4 chưa có điểm. Điểm là ước lượng ban đầu, chưa đối chiếu với tốc độ thật.
