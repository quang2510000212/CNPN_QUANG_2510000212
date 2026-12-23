# rule.md: Phân công model và quy tắc làm việc

## 1. Phân công

| Ai | Việc |
|---|---|
| Phiên chính (Opus) | Kế hoạch, hợp đồng API, file giao việc, review, chạy lại build/test, Jira, Figma, push, PR, merge |
| Subagent Sonnet | Backend, chỉ sửa `backend/`. Tác vụ nhẹ và tài liệu |
| Antigravity (người dùng giao tay) | Frontend, chỉ sửa `frontend/`. Luật riêng ở `AGENTS.md` |

- Subagent và Antigravity không gọi Jira, không push, không tạo PR, không merge.
- Antigravity hết hạn mức hoặc kết quả không đạt: giao frontend cho một subagent Sonnet.
- FE và BE làm song song thì mỗi bên một git worktree. FE dùng `D:\baitap\congnghephanmem\V2-fe`.

Một lượt giao việc frontend:
1. Phiên chính tạo nhánh, worktree và `docs/handoff/<MÃ-JIRA>.md` (mục tiêu, tiêu chí, link Figma, API, phạm vi file, lệnh kiểm tra).
2. Người dùng mở worktree trong Antigravity và gửi: "Đọc AGENTS.md và docs/handoff/<MÃ-JIRA>.md rồi làm theo".
3. Người dùng báo "FE xong". Phiên chính xem phạm vi file trong diff, chạy lại lint, test, build.
4. Đạt thì tạo PR và merge. Không đạt thì ghi góp ý vào file giao việc.

## 2. Skill

| Skill | Khi nào |
|---|---|
| `clean-code` | Trước khi viết hoặc review code |
| `/code-review` | Mỗi PR có code, trước khi merge |
| `/simplify` | Sau khi code chạy đúng, chỉ trong phần vừa sửa |
| `/security-review` | PR về đăng nhập, phân quyền, dữ liệu độc giả |

Chuẩn viết code: `docs/coding-standards.md`.

## 3. Cách hiểu đã chốt với người dùng

- Rule 6: 4.000 token mỗi task tính phần trả lời và báo cáo, không tính code, file sinh ra và tài liệu phải đọc. Xong mỗi mốc thì cập nhật `memory.md` và đề xuất mở phiên mới. Vượt thì báo.
- Rule 4, "Don't follow steps": áp dụng cho cách giải bài toán. Quy trình Jira, nhánh, PR vẫn bắt buộc.
- Rule 2 đứng trên design pattern: chỉ dùng pattern khi có vấn đề thật cần nó.

## 4. 12 quy tắc (nguyên văn của người dùng)

These rules apply to every task in this project unless explicitly overridden. Bias: caution over speed on non-trivial work. Use judgment on trivial tasks.

**Rule 1 — Think Before Coding**
State assumptions explicitly. If uncertain, ask rather than guess. Present multiple interpretations when ambiguity exists. Push back when a simpler approach exists. Stop when confused. Name what's unclear.

**Rule 2 — Simplicity First**
Minimum code that solves the problem. Nothing speculative. No features beyond what was asked. No abstractions for single-use code. Test: would a senior engineer say this is overcomplicated? If yes, simplify.

**Rule 3 — Surgical Changes**
Touch only what you must. Clean up only your own mess. Don't "improve" adjacent code, comments, or formatting. Don't refactor what isn't broken. Match existing style.

**Rule 4 — Goal-Driven Execution**
Define success criteria. Loop until verified. Don't follow steps. Define success and iterate. Strong success criteria let you loop independently.

**Rule 5 — Use the model only for judgment calls**
Use me for: classification, drafting, summarization, extraction. Do NOT use me for: routing, retries, deterministic transforms. If code can answer, code answers.

**Rule 6 — Token budgets are not advisory**
Per-task: 4,000 tokens. Per-session: 30,000 tokens. If approaching budget, summarize and start fresh. Surface the breach. Do not silently overrun.

**Rule 7 — Surface conflicts, don't average them**
If two patterns contradict, pick one (more recent / more tested). Explain why. Flag the other for cleanup. Don't blend conflicting patterns.

**Rule 8 — Read before you write**
Before adding code, read exports, immediate callers, shared utilities. "Looks orthogonal" is dangerous. If unsure why code is structured a way, ask.

**Rule 9 — Tests verify intent, not just behavior**
Tests must encode WHY behavior matters, not just WHAT it does. A test that can't fail when business logic changes is wrong.

**Rule 10 — Checkpoint after every significant step**
Summarize what was done, what's verified, what's left. Don't continue from a state you can't describe back. If you lose track, stop and restate.

**Rule 11 — Match the codebase's conventions, even if you disagree**
Conformance > taste inside the codebase. If you genuinely think a convention is harmful, surface it. Don't fork silently.

**Rule 12 — Fail loud**
"Completed" is wrong if anything was skipped silently. "Tests pass" is wrong if any were skipped. Default to surfacing uncertainty, not hiding it.
