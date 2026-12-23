"""Kiểm tra truy vết BR <- FR -> UC -> SCR, link nội bộ, hợp đồng API và ma trận quyền.

Chạy: python scripts/kiem-tra-truy-vet.py [thư mục docs]
Trả mã lỗi 1 nếu có bất kỳ sai lệch nào.
"""
import re
import sys
from pathlib import Path

EXPECTED = {"BR": 14, "FR": 41, "UC": 30, "SCR": 18}
CODE = re.compile(r"(?<![\w-])(BR|FR|UC|SCR)-(\d+)\b")
LINK = re.compile(r"\]\(([^)\s]+)\)")
PERMISSION = re.compile(r"`([A-Z]+(?:_[A-Z]+)+)`")
API = re.compile(r"`(?:GET|POST|PUT|DELETE) /api\S*`")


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


def table_rows(path):
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.startswith("|"):
            yield [c.strip() for c in line.strip().strip("|").split("|")]


def expected_access(access, grants, errors, where):
    """Kết quả mong đợi cho Khách, ADMIN, LIBRARIAN, READER với dữ liệu khởi tạo."""
    if access == "Công khai":
        return ["✓"] * 4
    if access == "Đăng nhập":
        return ["401"] + ["✓"] * 3
    needed = PERMISSION.findall(access)
    unknown = [p for p in needed if p not in grants]
    if unknown or not needed:
        errors.append(f"{where}: quyền không hợp lệ {access}")
        return None
    return ["401"] + ["✓" if any(grants[p][i] for p in needed) else "403" for i in range(3)]


def check_permissions(docs, errors):
    grants = {}
    for cells in table_rows(docs / "analysis" / "02-fsd.md"):
        if len(cells) == 5 and PERMISSION.fullmatch(cells[0]):
            grants[cells[0].strip("`")] = [c == "✓" for c in cells[2:]]

    apis, covered, used = {}, set(), set()
    for cells in table_rows(docs / "api-contract.md"):
        if API.fullmatch(cells[0]):
            if cells[0] in apis:
                errors.append(f"api-contract.md: trùng {cells[0]}")
            apis[cells[0]] = cells[1]
            covered |= set(codes(cells[2]))
            used |= set(PERMISSION.findall(cells[1]))
            if not codes(cells[2]) or not codes(cells[3]):
                errors.append(f"api-contract.md: {cells[0]} thiếu FR hoặc SCR")
        elif cells[0].startswith("FR-"):
            covered |= set(codes(cells[0]))
    errors += [f"api-contract.md: chưa có {fr}" for fr in
               (f"FR-{i:02d}" for i in range(1, EXPECTED["FR"] + 1)) if fr not in covered]
    errors += [f"api-contract.md: quyền {p} không dùng ở API nào" for p in sorted(set(grants) - used)]

    screens = {c[0]: c[2] for c in table_rows(docs / "analysis" / "00-ma-tran-truy-vet.md")
               if c[0].startswith("SCR-")}
    sources = {**apis, **screens}
    seen = set()
    for cells in table_rows(docs / "permission-matrix.md"):
        key = cells[0] if API.fullmatch(cells[0]) else cells[0][:6]
        if key not in sources:
            if key.startswith("SCR-") or API.fullmatch(cells[0]):
                errors.append(f"permission-matrix.md: thừa {key}")
            continue
        seen.add(key)
        want = expected_access(sources[key], grants, errors, key)
        have = ["401" if c == "Đăng nhập" else c for c in cells[2:]]
        if cells[1] != sources[key] or (want and have != want):
            errors.append(f"permission-matrix.md: {key} lệch với nguồn")
    errors += [f"permission-matrix.md: thiếu {k}" for k in sources if k not in seen]
    return len(apis)


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    root = Path(__file__).resolve().parent.parent
    docs = Path(sys.argv[1]) if len(sys.argv) > 1 else root / "docs"
    errors = []
    links = read_matrix(docs / "analysis" / "00-ma-tran-truy-vet.md", errors)
    check_matrix(links, errors)
    check_docs(docs, links, errors)
    api_count = check_permissions(docs, errors)
    for error in errors:
        print("LỖI:", error)
    print(f"{len(links)} mã, {api_count} API, {len(errors)} lỗi")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
