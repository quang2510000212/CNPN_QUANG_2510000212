# memory.md: Trạng thái dự án

Đọc file này đầu tiên khi mở phiên mới, sau đó đọc `rule.md`. Cập nhật sau mỗi đợt việc.

Cập nhật lần cuối: 2026-12-23. Đang ở **Giai đoạn 1**, ticket `CQ2-1` (In Progress), nhánh `feature/CQ2-1-tai-lieu-giai-doan-1`.

Kế hoạch đã duyệt: [docs/ke-hoach-giai-doan-1.md](docs/ke-hoach-giai-doan-1.md).

## Đã làm

- Đã khởi tạo và push `main`, `develop`, nhánh tài liệu lên GitHub. Từ đây không push thẳng `main`, `develop` nữa. Repo này dùng tài khoản `quang2510000212` qua `credential.https://github.com.username` trong git config local.
- `docs/analysis/00` đến `05` đã viết và đối chiếu chéo mã. Đã được duyệt.
- 6 tài liệu kỹ thuật (bước 3b), **chờ duyệt**: `docs/architecture.md`, `erd.md`, `api-contract.md` (81 API), `permission-matrix.md`, `testing/test-plan.md`, `risk-change-log.md`. Cả 5 sơ đồ mermaid render được. Đây là thiết kế, chưa chạy thử; điểm phải kiểm chứng ở mục 8 của `architecture.md`.
- `scripts/kiem-tra-truy-vet.py`: kiểm tra đủ mã, đủ liên kết, link nội bộ, ma trận quyền khớp với FSD và hợp đồng API.
- Jira ghi được: đã tạo `CQ2-1`.
- `CLAUDE.md`, `rule.md`, `AGENTS.md`, `docs/coding-standards.md`, skill `clean-code`.
- Figma: ghi được dù seat là View (đã tạo rồi xóa một frame tạm, file vẫn trống). Chưa vẽ màn hình nào.

## Đang chặn, chờ người dùng

1. **`gh` chưa đăng nhập** (Git thì đã được), nên chưa tạo và merge PR bằng lệnh được.
2. **CH-07, CH-08** chờ duyệt (`00` mục 5). Hợp đồng API đã viết theo đề xuất và ghi rõ "chờ duyệt". Duyệt xong: đưa vào FR-02, FR-03, FR-08, FR-09 của FSD, bỏ nhãn chờ duyệt, cập nhật nhật ký thay đổi.
3. Bốn điểm suy ra ở mục 11 của `api-contract.md`: người dùng xem, không ý kiến thì giữ.

Zip gốc đã thất lạc. Ngày 2026-12-23 người dùng đồng ý soạn lại từ repo cũ `CNPN_QUANLYTIEMSACH` (chỉ đọc), duyệt `00` đến `05` và CH-01 đến CH-06.

## Bước tiếp theo

1. Vẽ Figma (bước 6 của kế hoạch): vẽ thử một frame, rồi token, component, 18 frame Desktop và 6 frame Mobile. Ghi link từng frame vào `04`. Nên mở phiên mới.
2. `gh` đăng nhập xong: tạo PR vào `develop` khi tài liệu hoàn tất.
3. Hết Giai đoạn 1 thì dừng, chờ duyệt.

## Lưu ý

- Email git trên máy đang là `quang.vvt`, không phải địa chỉ email đầy đủ, nên commit có thể không gắn với tài khoản GitHub nào.
- Maven Central truy cập được (HTTP 200), nhưng chưa build thử backend. Việc đầu tiên của Sprint 1 là build khung Spring Boot bằng JDK 21.
- Docker Desktop đang tắt, cần bật trước Sprint 1.
- Tài khoản Figma: seat View, gói Starter, tối đa 20 lượt gọi đọc mỗi tháng. Gom việc, hạn chế lượt đọc.
