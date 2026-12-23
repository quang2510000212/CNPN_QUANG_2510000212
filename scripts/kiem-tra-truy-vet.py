"""Kiểm tra truy vết BR <- FR -> UC -> SCR và link nội bộ của tài liệu.

Chạy: python scripts/kiem-tra-truy-vet.py [thư mục docs]
Trả mã lỗi 1 nếu có bất kỳ sai lệch nào.
"""
import re
import sys
from pathlib import Path

EXPECTED = {"BR": 14, "FR": 41, "UC": 30, "SCR": 18}
CODE = re.compile(r"(?<![\w-])(BR|FR|UC|SCR)-(\d+)\b")
LINK = re.compile(r"\]\(([^)\s]+)\)")


def codes(text):
    return ["-".join(m) for m in CODE.findall(text)]


def read_matrix(path, errors):
    """Mỗi dòng bảng bắt đầu bằng một mã là một định nghĩa; mã còn lại trên dòng là liên kết."""
    links = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if not line.startswith("|") or not CODE.fullmatch(cells[0]):
            continue
        if cells[0] in links:
            errors.append(f"Trùng mã {cells[0]}")
        links[cells[0]] = set(codes(" ".join(cells[1:])))
    return links


def check_matrix(links, errors):
    for kind, count in EXPECTED.items():
        want = {f"{kind}-{i:02d}" for i in range(1, count + 1)}
        have = {c for c in links if c.startswith(kind + "-")}
        errors += [f"Thiếu {c}" for c in sorted(want - have)]
        errors += [f"Thừa {c}" for c in sorted(have - want)]
    for source, target in (("FR", "BR"), ("FR", "UC"), ("UC", "SCR")):
        used = set()
        for code, linked in links.items():
            if not code.startswith(source + "-"):
                continue
            hits = {c for c in linked if c.startswith(target + "-")}
            used |= hits
            if not hits:
                errors.append(f"{code} không nối tới {target} nào")
        defined = {c for c in links if c.startswith(target + "-")}
        errors += [f"{c} không có {source} nào nối tới" for c in sorted(defined - used)]


def check_docs(docs, links, errors):
    for path in sorted(docs.rglob("*.md")):
        text = path.read_text(encoding="utf-8")
        name = path.relative_to(docs).as_posix()
        if path.parent.name == "analysis":
            errors += [f"{name}: mã {c} chưa được định nghĩa" for c in sorted(set(codes(text)) - set(links))]
        for target in LINK.findall(text):
            if re.match(r"[a-z]+:|#", target):
                continue
            if not (path.parent / target.split("#")[0]).exists():
                errors.append(f"{name}: link hỏng {target}")


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    root = Path(__file__).resolve().parent.parent
    docs = Path(sys.argv[1]) if len(sys.argv) > 1 else root / "docs"
    errors = []
    links = read_matrix(docs / "analysis" / "00-ma-tran-truy-vet.md", errors)
    check_matrix(links, errors)
    check_docs(docs, links, errors)
    for error in errors:
        print("LỖI:", error)
    print(f"{len(links)} mã, {len(errors)} lỗi")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
