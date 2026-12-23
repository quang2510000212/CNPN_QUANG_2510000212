# memory.md: Trạng thái dự án

Đọc file này đầu tiên khi mở phiên mới, sau đó đọc `rule.md`. Cập nhật sau mỗi đợt việc.

Cập nhật lần cuối: 2026-12-23. Đang ở **Giai đoạn 1**, ticket `CQ2-1` (In Progress), nhánh `feature/CQ2-1-tai-lieu-giai-doan-1`.

Kế hoạch đã duyệt: [docs/ke-hoach-giai-doan-1.md](docs/ke-hoach-giai-doan-1.md).

## Đã làm

- Repo local có `main`, `develop` và nhánh tài liệu.
- Jira ghi được: đã tạo `CQ2-1`.
- `CLAUDE.md`, `rule.md`, `AGENTS.md`, `docs/coding-standards.md`, skill `clean-code`.
- Figma: ghi được dù seat là View (đã tạo rồi xóa một frame tạm, file vẫn trống). Chưa vẽ màn hình nào.

## Đang chặn, chờ người dùng

Kiểm tra lại ngày 2026-12-23.

1. **Chưa có `tai-lieu-giai-doan-1.zip`** trong `V2`; cũng không thấy trong Downloads, Desktop, Documents. Chặn: nhập tài liệu, câu hỏi mở, tài liệu kỹ thuật, script truy vết, màn hình Figma.
2. **Chưa đăng nhập GitHub.** `gh` đã cài nhưng chưa `gh auth login`; Git cũng không có thông tin đăng nhập dùng được khi chạy không tương tác. Trước đó push bằng tài khoản `quangthangnho` bị 403, nên phải đăng nhập bằng `quang2510000212` rồi chạy `gh auth setup-git`. Remote vẫn rỗng.

## Bước tiếp theo

1. Push `main` và `develop` (một lần khởi tạo, đã được duyệt), rồi push nhánh tài liệu.
2. Có zip: làm tiếp từ bước 2 của kế hoạch.
3. Hết Giai đoạn 1 thì dừng, chờ duyệt.

## Lưu ý

- Email git trên máy đang là `quang.vvt`, không phải địa chỉ email đầy đủ, nên commit có thể không gắn với tài khoản GitHub nào.
- Maven Central truy cập được (HTTP 200), nhưng chưa build thử backend. Việc đầu tiên của Sprint 1 là build khung Spring Boot bằng JDK 21.
- Docker Desktop đang tắt, cần bật trước Sprint 1.
- Tài khoản Figma: seat View, gói Starter, tối đa 20 lượt gọi đọc mỗi tháng. Gom việc, hạn chế lượt đọc.
