# Quy trình đóng góp

Áp dụng cho mọi thay đổi vào repo này.

## Trước khi bắt đầu (DoR)

- Ticket có trong [bản đồ ticket](docs/jira-ticket-map.md), đủ tiêu chí chấp nhận và link tài liệu; ticket FE có link Figma.
- Sprint chứa ticket đã được start. Sprint chưa start thì không làm.
- Hợp đồng API liên quan đã chốt.

## Các bước

1. Chuyển ticket sang In Progress.
2. Tạo nhánh từ `develop` mới nhất: `feature/<MÃ-JIRA>-mo-ta-ngan`.

   ```bash
   git fetch origin
   git switch --no-track -c feature/<MÃ-JIRA>-mo-ta-ngan origin/develop
   ```

3. Viết code theo [chuẩn viết code](docs/coding-standards.md). Chỉ sửa phần thuộc ticket.
4. Commit bắt đầu bằng mã Jira: `<MÃ-JIRA> Thêm API tra cứu sách`.
5. Chạy kiểm tra trên máy (bảng dưới). Lỗi thì không tạo PR.
6. Push nhánh, tạo PR vào `develop`, tiêu đề bắt đầu bằng mã Jira, điền đủ mẫu mô tả.
7. Đợi pipeline đạt. PR có code hoặc cấu hình chạy được AI rà soát; nhận xét đăng trên PR, ghi rõ là của AI. Người làm đọc, sửa hoặc trả lời từng nhận xét, rồi merge bằng merge commit.
8. Xóa nhánh vừa merge, cả trên GitHub và trên máy. GitHub chỉ giữ lâu dài `main` và `develop`.

   ```bash
   gh pr merge <số PR> --merge --delete-branch
   ```

   Riêng PR `develop` vào `main` thì không dùng `--delete-branch`.
9. Chuyển ticket sang Done. Không chuyển trước khi merge.

| Phần | Lệnh |
|---|---|
| Backend | `mvn -B verify` trong `backend/`, `JAVA_HOME` trỏ tới JDK 21, Docker đang chạy |
| Frontend | `npm run lint`, `npm run format:check`, `npm test`, `npm run build` trong `frontend/` |
| Tài liệu | `python scripts/kiem-tra-truy-vet.py` |

GitHub Actions chạy lại các lệnh trên và build image Docker cho mỗi PR ([ci.yml](.github/workflows/ci.yml)).

## Xong nghĩa là (DoD)

- Đạt mọi tiêu chí chấp nhận của ticket.
- Build, lint, test đã chạy thật và đạt.
- PR ghi kết quả thật và phần chưa kiểm chứng; đã review, đã merge.

## Không làm

- Push thẳng hoặc force-push `main`, `develop`.
- Merge `develop` vào `main` khi người dùng chưa đồng ý.
- Commit file quy tắc làm việc với AI (`CLAUDE.md`, `rule.md`, `memory.md`, `AGENTS.md`, `.claude/`). Các file này chỉ nằm trên máy.
- Commit secret. Chỉ commit `.env.example`.
- Merge khi pipeline của PR báo lỗi.
