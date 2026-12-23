---
name: clean-code
description: Dùng trước khi viết, sửa hoặc review code trong frontend/ hay backend/. Nạp chuẩn đặt tên, design pattern, anti-pattern và test của dự án thư viện.
---

# Clean code

## Đọc trước

1. `docs/coding-standards.md`
2. `rule.md`

Skill này không chép lại nội dung hai file trên.

## Trước khi viết

- [ ] Nêu được tiêu chí hoàn thành và mã BR/FR liên quan.
- [ ] Nêu rõ giả định. Chưa rõ thì hỏi.
- [ ] Đã đọc code gọi và code dùng chung ở chỗ sẽ sửa.
- [ ] Có API thì đã đối chiếu `docs/api-contract.md`.
- [ ] Chọn cách đơn giản nhất. Chỉ dùng pattern khi có vấn đề thật.

## Trước khi báo xong

- [ ] Diff chỉ chứa thay đổi cần cho việc này.
- [ ] Tên, phân lớp đúng chuẩn. Không có anti-pattern trong tài liệu.
- [ ] Quyền kiểm tra ở server theo mã quyền.
- [ ] Test nêu lý do nghiệp vụ và sẽ đỏ khi luật đổi.
- [ ] Đã chạy lint, test, build. Ghi kết quả thật.
- [ ] Nói rõ phần bị bỏ qua hoặc chưa kiểm chứng.
