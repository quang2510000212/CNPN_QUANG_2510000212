# memory.md: Trạng thái dự án

Đọc file này đầu tiên khi mở phiên mới, sau đó đọc `rule.md`. Cập nhật sau mỗi đợt việc.

Cập nhật lần cuối: 2026-12-23. Đang ở **Giai đoạn 1**, ticket `CQ2-1` (In Progress), nhánh `feature/CQ2-1-tai-lieu-giai-doan-1`.

Kế hoạch đã duyệt: [docs/ke-hoach-giai-doan-1.md](docs/ke-hoach-giai-doan-1.md).

## Đã làm

- Đã khởi tạo và push `main`, `develop`, nhánh tài liệu lên GitHub. Từ đây không push thẳng `main`, `develop` nữa. Repo này dùng tài khoản `quang2510000212` qua `credential.https://github.com.username` trong git config local.
- Jira ghi được: đã tạo `CQ2-1`.
- `CLAUDE.md`, `rule.md`, `AGENTS.md`, `docs/coding-standards.md`, skill `clean-code`.
- Figma: ghi được dù seat là View (đã tạo rồi xóa một frame tạm, file vẫn trống). Chưa vẽ màn hình nào.

## Đang chặn, chờ người dùng

Kiểm tra lại ngày 2026-12-23.

1. **Không có `tai-lieu-giai-doan-1.zip`.** Đã tìm theo tên trong `C:\Users\QUANG`, ổ D và nhật ký phiên cũ, người dùng cũng không tìm thấy. Chờ người dùng chọn: tìm lại ở cuộc chat đã tạo ra nó, hoặc cho soạn lại từ đầu. Chặn mọi bước từ bước 2 của kế hoạch.
2. **`gh` chưa đăng nhập** (Git thì đã được), nên chưa tạo và merge PR bằng lệnh được.

## Bước tiếp theo

1. Có tài liệu hoặc được duyệt soạn lại: làm tiếp từ bước 2 của kế hoạch.
2. `gh` đăng nhập xong: tạo PR vào `develop` khi tài liệu hoàn tất.
3. Hết Giai đoạn 1 thì dừng, chờ duyệt.

## Lưu ý

- Email git trên máy đang là `quang.vvt`, không phải địa chỉ email đầy đủ, nên commit có thể không gắn với tài khoản GitHub nào.
- Maven Central truy cập được (HTTP 200), nhưng chưa build thử backend. Việc đầu tiên của Sprint 1 là build khung Spring Boot bằng JDK 21.
- Docker Desktop đang tắt, cần bật trước Sprint 1.
- Tài khoản Figma: seat View, gói Starter, tối đa 20 lượt gọi đọc mỗi tháng. Gom việc, hạn chế lượt đọc.
