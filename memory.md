# memory.md: Trạng thái dự án

Đọc file này đầu tiên khi mở phiên mới, sau đó đọc `rule.md`. Cập nhật sau mỗi đợt việc.

Cập nhật lần cuối: 2026-12-23. **Giai đoạn 1 đã duyệt. Giai đoạn 2 (backlog Jira) đã làm xong, chờ người dùng duyệt.** Chưa start sprint nào, chưa có mã nguồn.

## Đã làm

- `main`, `develop` đã khởi tạo; không push thẳng hai nhánh này. Repo dùng tài khoản `quang2510000212` qua `credential.https://github.com.username` trong git config local.
- Giai đoạn 1 (`CQ2-1`, PR đã merge): tài liệu phân tích `docs/analysis/00` đến `05`, tài liệu kỹ thuật (`architecture`, `erd`, `api-contract` 81 API, `permission-matrix`, `testing/test-plan`, `risk-change-log`), Figma 18 màn hình. Người dùng duyệt ngày 2026-12-23, giữ nguyên bốn điểm ở mục 11 của `api-contract.md`. Kiến trúc là thiết kế, chưa chạy thử; điểm phải kiểm chứng ở mục 8 của `architecture.md`.
- Giai đoạn 2 (`CQ2-180`): 196 ticket trên Jira `CQ2`, đã đọc lại và đối chiếu bằng script: đủ 41 FR, mỗi FR có `[BE]` và `[FE]`, đúng Epic, liên kết và sprint. Số ticket ở [docs/jira-ticket-map.md](docs/jira-ticket-map.md). Quy trình ở [CONTRIBUTING.md](CONTRIBUTING.md).
- Bốn sprint đều ở trạng thái chưa start. Điểm story: 34, 55, 43, 40; Sprint 1 thêm 8 điểm cho ba Task khung.
- `scripts/kiem-tra-truy-vet.py`: kiểm tra đủ mã, đủ liên kết, link nội bộ, ma trận quyền khớp với FSD và hợp đồng API.
- `CLAUDE.md`, `rule.md`, `AGENTS.md`, `docs/coding-standards.md`, skill `clean-code`.
- Figma: 18 frame Desktop, 6 frame Mobile, 20 khung phụ, token và component dùng chung. Link ở `docs/analysis/04-thiet-ke-ui.md`.

## Đang chờ người dùng

1. Duyệt Giai đoạn 2.
2. Đồng ý start `CQ2 Sprint 1`.

Zip gốc đã thất lạc. Ngày 2026-12-23 người dùng đồng ý soạn lại từ repo cũ `CNPN_QUANLYTIEMSACH` (chỉ đọc), duyệt `00` đến `05` và CH-01 đến CH-08.

## Bước tiếp theo

1. Người dùng duyệt và cho start Sprint 1.
2. Sprint 1 bắt đầu bằng khung: `CQ2-173` (backend), `CQ2-174` (frontend), `CQ2-175` (Docker Compose). Đạt rồi mới giao FR-01 đến FR-07.

## Lưu ý

- Sprint 2 nặng nhất (55 điểm, 13 FR). Tuần 7 của Sprint 4 dễ quá tải.
- Phần đặt trước của FR-26, FR-29, FR-33 để lại từ Sprint 3, làm ở `CQ2-157`, kiểm ở `CQ2-158`.
- Công cụ Jira đang dùng không xóa được ticket và không có lệnh tạo hàng loạt.
- Email git trên máy đang là `quang.vvt`, không phải địa chỉ email đầy đủ, nên commit có thể không gắn với tài khoản GitHub nào.
- Maven Central truy cập được (HTTP 200), nhưng chưa build thử backend. Việc đầu tiên của Sprint 1 là build khung Spring Boot bằng JDK 21.
- `gh` đã đăng nhập tài khoản `quang2510000212`.
- Docker Desktop đang tắt, cần bật trước Sprint 1.
- Tài khoản Figma: seat View, gói Starter, tối đa 20 lượt gọi đọc mỗi tháng. Gom việc, hạn chế lượt đọc.
