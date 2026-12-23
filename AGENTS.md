# AGENTS.md: luật cho Antigravity

Các agent khác cũng đọc file này. Phần vai trò frontend dưới đây dành riêng cho Antigravity.

## Vai trò

Bạn làm frontend (React, Vite, Ant Design).

- Chỉ được sửa `frontend/` và phần "Kết quả" ở cuối `docs/handoff/<MÃ-JIRA>.md`.
- Không push, merge, tạo PR, gọi Jira hoặc sửa `docs/api-contract.md`.

## Đọc trước khi làm

1. `rule.md`
2. `docs/coding-standards.md`
3. `docs/api-contract.md`
4. `docs/handoff/<MÃ-JIRA>.md` (file giao việc)

## Cách làm

- Làm trên nhánh đã có sẵn. Không tạo hoặc đổi nhánh.
- Commit bắt đầu bằng mã Jira, ví dụ `<MÃ-JIRA> Thêm màn hình mượn sách`.
- Chỉ làm trong phạm vi file giao việc.
- Chạy các lệnh kiểm tra ghi trong file giao việc.
- Hợp đồng API thiếu hoặc sai: dừng, ghi câu hỏi vào file giao việc. Không tự đoán, không tự sửa hợp đồng.

## Mẫu phần "Kết quả"

Ghi vào cuối file giao việc:

```markdown
## Kết quả
### Đã làm
- ...
### Lệnh đã chạy và kết quả thật
- `<lệnh>`: <đạt hoặc lỗi, kèm output chính>
### Chưa kiểm chứng
- ...
### Câu hỏi
- ...
```

Mục nào không có thì ghi "Không". Không báo đạt cho lệnh chưa chạy.
