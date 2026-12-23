# CLAUDE.md: Website phân quyền vai trò trong thư viện (LV23-038)

> **File này thay thế toàn bộ `D:\baitap\congnghephanmem\CLAUDE.md` và skill `kan-jira-github-workflow`.** Hai bản đó thuộc hệ thống cũ và vẫn tự nạp vì repo này nằm trong thư mục cũ. Không làm theo chúng.
>
> Không ghi vào hệ thống cũ: Jira `KAN`, GitHub `quang2510000212/CNPN_QUANLYTIEMSACH`. Chỉ đọc để tham khảo.

Mở phiên mới: đọc `memory.md`, rồi `rule.md`. Trả lời người dùng bằng tiếng Việt, ngắn gọn, nói rõ việc nào đã làm thật và việc nào chưa kiểm chứng.

## Hệ thống

| Mục | Giá trị |
|---|---|
| GitHub | https://github.com/quang2510000212/CNPN_QUANG_2510000212 |
| Jira | Project `CQ2`, board 34, cloudId `579f71eb-f839-4ea9-8f52-247d526b98df` |
| Figma | fileKey `x7s8dfEacEzTZXKkZqi6AI` |
| Công nghệ | React (Vite, Ant Design), Spring Boot 3 (Java 21, Maven), PostgreSQL 16 + Flyway, Keycloak 26 (OIDC Authorization Code + PKCE) |

Yêu cầu: cả hệ thống chạy được bằng một lệnh `docker compose up -d --build`.

## Giai đoạn

1. Tài liệu và thiết kế. 2. Backlog Jira. 3. Phát triển theo sprint. 4. Kiểm thử hệ thống và nghiệm thu. 5. Phát hành và bàn giao.

Hết mỗi giai đoạn: dừng, báo cáo, chờ người dùng duyệt.

## Jira

- Story viết "Là..., tôi muốn..., để...", có tiêu chí chấp nhận. Mỗi story có Task `[FE]` và `[BE]`; thêm `[QA]` khi có rủi ro (phân quyền, mượn trả, phạt).
- Story và Task cùng cấp: đặt dưới cùng Epic, nối Task với Story bằng issue link. Sub-task nằm dưới Task, số lượng theo độ phức tạp thật.
- Mỗi ticket có mã BR/FR/UC/SCR, link story gốc, link tài liệu; ticket FE có link frame Figma.
- Tạo thử một story đầy đủ, người dùng đồng ý mới tạo phần còn lại.
- Tra mã ticket trong `docs/jira-ticket-map.md` (tạo ở Giai đoạn 2). Không suy đoán số ticket.
- Bắt đầu làm thì chuyển In Progress. Chỉ chuyển Done sau khi PR đã merge.

## Sprint

- 4 sprint, mỗi sprint 2 tuần. Mỗi lúc chỉ một sprint chạy.
- Không chuyển ticket của sprint chưa start sang In Progress.
- Cuối sprint: báo cáo kết quả, việc còn dở, rồi hỏi người dùng trước khi đóng sprint và start sprint mới.

## Git và Pull Request

- Không push trực tiếp lên `main` hay `develop`. Ngoại lệ duy nhất đã được duyệt: một lần khởi tạo hai nhánh này.
- Nhánh `feature/<MÃ-JIRA>-mo-ta-ngan` tách từ `develop`. Commit và tiêu đề PR bắt đầu bằng mã Jira.
- Không dùng CI/CD, không tạo workflow GitHub Actions. Build, lint, test chạy trên máy trước khi tạo PR.
- PR vào `develop`: phiên chính review, tạo PR rồi merge ngay bằng merge commit. Build hoặc test lỗi thì không merge.
- PR `develop` vào `main`: hỏi người dùng trước khi merge.
- Mô tả PR: ticket, đã thay đổi gì, cách kiểm tra kèm kết quả thật, phần chưa kiểm chứng.
- Không force-push nhánh chung. Không commit secret.

## Build backend

Java mặc định trên máy là 1.8. Đặt `JAVA_HOME` trỏ tới JDK 21 trước khi chạy Maven:

```powershell
$env:JAVA_HOME = "$env:USERPROFILE\.jdks\graalvm-jdk-21.0.7"
```

Không gọi là "xong" khi chưa build và chạy test thật.
