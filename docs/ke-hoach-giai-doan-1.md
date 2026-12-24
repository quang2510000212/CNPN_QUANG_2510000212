# Kế hoạch: hoàn tất Giai đoạn 1 (LV23-038, hệ thống mới CQ2)

## Context

Đồ án cần dựng lại quy trình trên Jira, GitHub và Figma mới. Lần trước backend chưa build được lần nào và GitHub Actions có 0 lần chạy. Kế hoạch này **chỉ gồm Giai đoạn 1**: tài liệu, thiết kế kỹ thuật, 18 màn hình Figma, kiểm tra truy vết. Làm xong thì dừng chờ duyệt. Giai đoạn 2 và 3 lập kế hoạch riêng sau đó.

## Kết quả kiểm tra (2026-12-23, chỉ đọc)

| Mục | Kết quả | Chưa kiểm chứng / cần làm |
|---|---|---|
| GitHub `CNPN_QUANG_2510000212` | Đọc được. Public, rỗng, chưa có nhánh | Quyền push. Máy chưa có `gh`, nên chưa có cách tạo PR bằng lệnh |
| Jira `CQ2` | Đọc được. 0 ticket, board 34, có sẵn "CQ2 Sprint 1" (chưa start). Loại: Epic, Story, Task, Bug, Subtask. Công cụ có lệnh start/đóng sprint | Chưa thử ghi |
| Figma | Đọc được, 1 trang "Page 1" | Seat View, gói Starter: tối đa 20 lượt đọc/tháng; chưa rõ có ghi được không |
| Source `V2` | Trống, dùng làm gốc repo mới, code lại từ đầu | |
| `tai-lieu-giai-doan-1.zip` | **Chưa có trong V2** ở lần kiểm tra cuối | Bạn chép vào; đây là điều kiện để làm bước 2 trở đi |
| Maven | Maven Central trả HTTP 200. Có Maven 3.9.14 và JDK 21 (`~/.jdks/graalvm-jdk-21.0.7`) | Chưa build thử. Java mặc định là 1.8, phải đặt `JAVA_HOME` |
| Docker | Đã cài, Docker Desktop đang tắt | Bật trước Sprint 1 |

## Quyết định đã chốt

- V2 là thư mục source, code lại từ đầu, không chép code cũ.
- Được push trực tiếp **một lần** để khởi tạo `main` và `develop`. Sau đó mọi thay đổi đi qua PR vào `develop`.
- (Đã thay ngày 2026-12-24 bằng CI/CD theo yêu cầu CMP101, xem `risk-change-log.md`) **Không dùng CI/CD trên GitHub**, không tạo workflow Actions. Build và test chạy trên máy trước khi tạo PR; ghi kết quả thật vào mô tả PR.
- **PR vào `develop` tự merge**: phiên chính review, tạo PR rồi merge ngay (merge commit), không chờ bạn duyệt. Build hoặc test lỗi thì không merge. Merge xong mới chuyển ticket sang Done.
- PR `develop` → `main` lúc phát hành: hỏi bạn một lần trước khi merge.
- **Antigravity làm FE từ Sprint 1**, bạn giao tay trong Antigravity IDE; subagent Sonnet làm BE. Chi tiết ở mục "Phối hợp với Antigravity".
- Figma: thử một frame trước, không ghi được thì dừng và báo.

## Các bước

1. **Khởi tạo repo**
   - Commit đầu chỉ có `README.md` và `.gitignore`, push lên `main`, tạo `develop` từ đó.
   - Tạo **một** ticket trong CQ2: Task "Tài liệu và thiết kế Giai đoạn 1", không gán sprint. Cần nó để có mã cho nhánh và commit khi backlog chưa tồn tại. Chuyển In Progress, tạo nhánh `feature/CQ2-<số>-tai-lieu-giai-doan-1`.
2. **Nhập tài liệu** (cần zip)
   - Giải nén vào thư mục tạm riêng, xem danh sách file, rồi chép 6 file vào `docs/analysis/`.
   - Đọc `00` và `05` trước, sau đó phần câu hỏi mở của `02` và "Điểm cần xác nhận" của `04`.
3. **Trình câu hỏi mở**, gom theo nhóm, mỗi câu có phương án đề xuất và ảnh hưởng. Chắc chắn có:
   - Export phiếu mượn cần `REPORT_VIEW`, còn màn hình chứa nó cần `LOAN_CREATE`.
   - Có chặn đặt trước và gia hạn khi thẻ bị khóa hoặc còn nợ phạt không.
   - Ghi quyết định vào FSD và các file liên quan. Câu nào chưa chốt thì giữ trạng thái mở.
3b. **Viết 6 tài liệu còn thiếu** của Giai đoạn 1 (xem "Bộ tài liệu sử dụng"): kiến trúc, ERD, hợp đồng API, ma trận quyền, kế hoạch kiểm thử, nhật ký rủi ro và thay đổi. Chỉ viết sau khi chốt câu hỏi mở. Phiên chính duyệt hợp đồng API và ma trận quyền.
4. **Sửa liên kết** trỏ tới `docs/analysis/`, `docs/api-contract.md`, `docs/erd.md` của repo cũ. Trỏ sang `docs/api-contract.md` và `docs/erd.md` vừa viết ở bước 3b, không để link hỏng.
5. **Script truy vết** `scripts/kiem-tra-truy-vet.py`, chỉ dùng thư viện chuẩn Python, trả mã lỗi khác 0 khi sai:
   - Đủ 14 BR, 41 FR, 30 UC, 18 SCR, không trùng mã.
   - Mỗi BR tới được FR, UC, SCR; và ngược lại, mỗi FR, UC, SCR về được ít nhất một BR.
   - Mỗi mã quyền và SCR trong hợp đồng API, ma trận quyền đều có trong FSD và `00`.
   - Mã dùng ở `01` đến `05` đều có trong `00`; link nội bộ không hỏng.
6. **Figma** (sau bước 3, vì quyết định có thể đổi màn hình)
   - Nạp skill `figma-use`, tạo session, vẽ thử một frame và kiểm tra bằng một ảnh chụp.
   - Ghi được thì tạo màu, chữ và component dùng chung trước, rồi vẽ 18 frame `SCR-xx Tên / Desktop 1440` và bản Mobile 375 cho màn hình độc giả. Layer chỉnh sửa được, dùng auto layout.
   - Gom nhiều màn hình mỗi lượt ghi, lấy node ID từ kết quả ghi, hạn chế lượt đọc.
   - Ghi link từng frame vào `docs/analysis/04-thiet-ke-ui.md`.
7. **File bàn giao**: `CLAUDE.md`, `rule.md`, `memory.md`, `AGENTS.md` ở gốc V2. `AGENTS.md` là luật cho Antigravity, ngắn, trỏ về tài liệu chung thay vì chép lại. Kèm `docs/coding-standards.md` và skill `clean-code` (xem "Chuẩn viết code").
   - V2 nằm trong thư mục dự án cũ, nên `CLAUDE.md` cũ (quy trình KAN, merge và push thẳng) vẫn tự nạp. `CLAUDE.md` mới phải ghi rõ nó thay thế toàn bộ bản đó và không ghi vào KAN hay repo cũ.
8. **Tạo PR vào `develop` và tự merge.** Cần GitHub CLI: bạn cài `gh` và tự chạy `gh auth login` (tôi không nhập thông tin đăng nhập). Sau đó tôi dùng `gh pr create` và `gh pr merge --merge`. Chưa có `gh` thì tôi push nhánh và đưa link để bạn tạo, merge PR bằng tay. Merge xong chuyển ticket Done.
9. **Dừng**, báo cáo và chờ duyệt Giai đoạn 1. Tự merge PR không thay cho bước duyệt này; góp ý của bạn được sửa bằng PR mới.

Phân công: phiên chính quyết định, review, thao tác Jira, Figma và Git. Subagent Sonnet soạn nháp tài liệu, sửa liên kết, viết script và soạn file bàn giao; không gọi Jira, không push.

## Bổ sung quy trình: các bước còn thiếu

Đối chiếu với vòng đời phát triển phần mềm. Mục đánh dấu (*) cần xem lại khi có zip, vì FSD có thể đã có một phần.

| Bước thiếu | Bổ sung gì | Đặt ở đâu |
|---|---|---|
| Thiết kế kỹ thuật (*) | Kiến trúc, ERD, hợp đồng API, ma trận quyền. FE và BE code độc lập nên phải chốt hợp đồng API trước | Giai đoạn 1, bước 3b |
| Kế hoạch kiểm thử | Phạm vi, loại test, tiêu chí vào/ra. Nối thêm mã test case (TC) vào ma trận truy vết: BR → FR → UC → SCR → TC | Kế hoạch: Giai đoạn 1. Test case: từng sprint |
| Rủi ro và thay đổi yêu cầu (*) | Bảng rủi ro; mỗi thay đổi ghi lý do, mã bị ảnh hưởng, người duyệt | Giai đoạn 1, cập nhật cuối sprint |
| Định nghĩa "sẵn sàng" và "xong" (DoR/DoD), ước lượng | DoD: build và test đạt trên máy, đã review, PR đã merge. Story point để biết sprint có quá tải không | Đầu Giai đoạn 2 |
| Task kiểm thử | Thêm `[QA] ...` cạnh `[FE]`, `[BE]` cho story có rủi ro: phân quyền, mượn trả, phạt | Giai đoạn 2 |
| Khung chạy được | Build BE và FE, chạy test trên máy; `docker compose` chạy được. Không dùng CI | Việc đầu tiên của Sprint 1 |
| Nghi thức sprint | Đầu sprint: chốt mục tiêu. Cuối sprint: demo, rút kinh nghiệm, kiểm thử hồi quy | Mỗi sprint |
| **Giai đoạn 4: kiểm thử hệ thống và nghiệm thu** | Test tích hợp, đầu cuối, phân quyền theo từng vai trò (401/403), kiểm tra NFR; người dùng nghiệm thu (UAT); sửa lỗi bằng ticket Bug | Cuối Sprint 4 |
| **Giai đoạn 5: phát hành và bàn giao** | PR `develop` → `main`, tag `v1.0.0`, hướng dẫn cài đặt và sử dụng, sao lưu dữ liệu, báo cáo, slide, demo | Sau nghiệm thu |

Giai đoạn 4 và 5 phải nằm trong 8 tuần. Khi có `05-ke-hoach-sprint.md`, kiểm tra Sprint 4 còn chỗ không; nếu không thì đề xuất tính năng cần cắt.

## Bộ tài liệu sử dụng

Đường dẫn dưới `docs/`. "Bắt buộc" là cần để làm bước sau, "Rút gọn" là chỉ cần 1 đến 2 trang.

| Tài liệu | Ai dùng | Tình trạng | Khi nào |
|---|---|---|---|
| `analysis/00-ma-tran-truy-vet.md` | Tất cả | Trong zip | GĐ 1 |
| `analysis/01-brd.md` | BA, giảng viên | Trong zip | GĐ 1 |
| `analysis/02-fsd.md` | FE, BE, QA | Trong zip | GĐ 1 |
| `analysis/03-use-case.md` | FE, BE, QA | Trong zip | GĐ 1 |
| `analysis/04-thiet-ke-ui.md` + Figma | FE | Trong zip, chưa vẽ Figma | GĐ 1 |
| `analysis/05-ke-hoach-sprint.md` | Tất cả | Trong zip | GĐ 1 |
| `architecture.md` (kiến trúc, luồng OIDC) | FE, BE | **Viết mới**, rút gọn | GĐ 1 |
| `erd.md` (kèm mô tả bảng) | BE | **Viết mới**, bắt buộc | GĐ 1 |
| `api-contract.md` | FE, BE, QA | **Viết mới**, bắt buộc | GĐ 1 |
| `permission-matrix.md` (vai trò × quyền × API × màn hình) | FE, BE, QA | **Viết mới**, bắt buộc vì là lõi đề tài | GĐ 1 |
| `testing/test-plan.md` | QA | **Viết mới**, rút gọn | GĐ 1 |
| `risk-change-log.md` | Điều phối | **Viết mới**, rút gọn | GĐ 1 |
| `jira-ticket-map.md` | Tất cả | Viết mới | GĐ 2 |
| `CONTRIBUTING.md` ở gốc repo (nhánh, PR, DoR/DoD) + mẫu PR | FE, BE | Viết mới, rút gọn | GĐ 2 |
| `testing/test-cases.md`, `testing/test-report.md` | QA | Viết mới | Từng sprint, GĐ 4 |
| `sprint-reports/sprint-N.md` | Nhóm, giảng viên | Viết mới, rút gọn | Cuối sprint |
| `deployment.md`, `user-guide.md` | Người vận hành, thủ thư, độc giả | Viết mới | GĐ 5 |

Repo cũ có bản tương ứng cho phần lớn tài liệu kỹ thuật (kiến trúc, ma trận quyền, ERD, API, kiểm thử, triển khai). Chỉ đọc tham khảo; nội dung mới phải theo mã trong `00`.

## Chuẩn viết code

**12 quy tắc của bạn** chép nguyên văn vào `rule.md`, áp dụng cho mọi task và mọi agent. Cách hiểu đã chốt:
- Rule 6: 4.000 token mỗi task tính phần trả lời và báo cáo; không tính code, file sinh ra, tài liệu phải đọc. Xong mỗi mốc thì cập nhật `memory.md` và đề xuất mở phiên mới. Vượt thì báo.
- Rule 4 "Don't follow steps" áp dụng cho cách giải bài toán; quy trình Jira, nhánh, PR vẫn bắt buộc.
- Rule 2 đứng trên design pattern: chỉ dùng pattern khi có vấn đề thật cần nó.

**Skill dùng**

| Skill | Khi nào | Tình trạng |
|---|---|---|
| `clean-code` (`.claude/skills/clean-code/SKILL.md`) | Trước khi viết hoặc review code | **Viết mới**, ngắn, trỏ tới `docs/coding-standards.md` |
| `/code-review` | Mỗi PR có code, trước khi merge | Có sẵn |
| `/simplify` | Sau khi code chạy đúng, chỉ trong phần vừa sửa (Rule 3) | Có sẵn |
| `/security-review` | PR về đăng nhập, phân quyền, dữ liệu độc giả | Có sẵn |

Không cài plugin cộng đồng: các skill có sẵn đã đủ, và Antigravity không dùng chung được plugin của Claude. `docs/coding-standards.md` là nguồn chung cho Claude, Sonnet và Antigravity.

**Nội dung `docs/coding-standards.md`** (khoảng 2 trang, có ví dụ đúng/sai theo nghiệp vụ thư viện)
- Đặt tên: theo thuật ngữ FSD, nói rõ ý nghĩa (`overdueDays`, không `d`); hàm là động từ, boolean là `is/has/can`; code tiếng Anh, chữ trên giao diện tiếng Việt.
- BE: Controller → Service → Repository; DTO tách khỏi Entity; constructor injection; xử lý lỗi tập trung; kiểm tra quyền ở server. Strategy cho cách tính phạt chỉ khi có từ hai cách tính thật.
- FE: tách gọi API, hook và giao diện; component một nhiệm vụ; không lặp logic quyền ở từng màn hình.
- Tránh: God class, logic nghiệp vụ trong controller hoặc component, số và chuỗi "ma thuật", nuốt exception, truy vấn N+1, trả thẳng Entity ra API, copy-paste, trừu tượng hóa sớm, `useEffect` thừa, hard-code tên vai trò thay vì mã quyền.
- Test nêu lý do nghiệp vụ (Rule 9), gắn mã BR/FR.

Phần máy kiểm tra được thì để công cụ làm (Rule 5): linter và formatter cho FE, BE được cấu hình ở việc đầu tiên của Sprint 1, chạy trên máy trước mỗi PR.

## Phối hợp với Antigravity (áp dụng từ Sprint 1)

| Ai | Làm gì |
|---|---|
| Claude, phiên chính | Kế hoạch, Jira, hợp đồng API, file giao việc, review, build/test lại, push, PR, merge |
| Subagent Sonnet | BE, chỉ sửa `backend/`; tác vụ nhẹ và tài liệu |
| Antigravity | FE, chỉ sửa `frontend/`. Không push, không merge, không gọi Jira, không sửa hợp đồng API |
| Bạn | Mở Antigravity, giao file việc, báo Claude khi nó làm xong |

Một lượt làm việc:
1. Claude tạo nhánh và git worktree riêng cho FE (`D:\baitap\congnghephanmem\V2-fe`), để hai agent không sửa cùng thư mục.
2. Claude viết `docs/handoff/<MÃ-JIRA>.md`: mục tiêu, tiêu chí chấp nhận, link Figma, API dùng tới, file được sửa, lệnh kiểm tra.
3. Bạn mở thư mục `V2-fe` trong Antigravity IDE và gửi: "Đọc AGENTS.md và docs/handoff/<MÃ-JIRA>.md rồi làm theo".
4. Antigravity commit trên nhánh đó (commit bắt đầu bằng mã Jira) và ghi kết quả vào cuối file giao việc. Bạn báo Claude "FE xong".
5. Claude xem diff, tự chạy lại lint, test, build; đạt thì tạo PR và merge, không đạt thì ghi góp ý vào file giao việc.

Sprint 1 thử với một ticket FE nhỏ trước. Antigravity hết hạn mức hoặc kết quả không đạt thì giao lại cho subagent FE Sonnet.

## Kiểm tra cuối

- Chạy script truy vết: đạt trên tài liệu thật, và báo lỗi khi cố tình xóa một liên kết BR trong bản sao tạm.
- Đối chiếu Figma: đủ 18 frame Desktop và các frame Mobile, đúng tên, là layer thật; mỗi SCR trong `04` có link đúng node.
- `git ls-remote` thấy `main`, `develop` và nhánh tài liệu; diff của PR không có secret hay file zip.
- Báo cáo tách rõ: đã làm và kiểm tra, đã làm nhưng chưa kiểm chứng, chưa làm.

## Chuẩn bị cho Sprint 1 (chưa làm trong kế hoạch này)

Việc đầu tiên là build một khung Spring Boot tối thiểu bằng JDK 21 trên máy và chạy test thật (`mvn -B verify`), trước khi giao code tính năng.
