#!/usr/bin/env python3
"""Create an empty specs/NNN-title directory, shifting existing specs if needed.

Usage: new_spec.py --title "My feature" [--number 12] [--specs-dir specs] [--dry-run]

- Specs that share a number are put one after the other (duplicate repair).
- With --number N: every spec numbered >= N moves up by one, then N-title is created.
- Without --number: uses (highest existing number + 1).
- After renaming, *.md files under specs/ are rewritten so references to renamed
  spec directories (e.g. `specs/030-foo/spec.md`, `030-foo`) and a spec's own
  "Spec NNN" labels follow the new names. Branch references (`feat/030-foo`,
  "Feature Branch" lines) are left alone because the git branch does not change.
- *.md files outside specs/ that mention a renamed spec are only reported.
--dry-run prints a DRAFT table and reference-edit summary without changing anything.
"""
import argparse, os, re, subprocess, sys
from pathlib import Path

PAT = re.compile(r"^(\d+)-(.+)$")
BRANCH_PREFIXES = ("feat", "fix", "chore", "docs", "refactor", "test", "hotfix", "release", "bugfix", "feature")
SKIP_DIRS = {"node_modules", ".git", ".nuxt", ".output", "dist", "coverage"}


def slugify(title: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")
    if not s:
        sys.exit("error: title produces an empty slug")
    return s


def rename(src: Path, dst: Path):
    print(f"RENAME {src} -> {dst}")
    # git mv keeps history for tracked dirs; fall back to a plain move for untracked ones.
    if subprocess.run(["git", "mv", str(src), str(dst)], capture_output=True).returncode != 0:
        src.rename(dst)


def build_name_regex(name_map):
    names = sorted(name_map, key=len, reverse=True)  # longest first: avoid prefix clashes
    # Not part of a longer name, and not a branch ref like feat/030-foo.
    # Paths such as specs/030-foo, ../030-foo and ./030-foo are still rewritten.
    branch = "".join(f"(?<!{re.escape(b)}/)" for b in BRANCH_PREFIXES)
    return re.compile(
        r"(?<![A-Za-z0-9_-])" + branch + "(?:" + "|".join(map(re.escape, names)) + r")(?![A-Za-z0-9_-])"
    )


def rewrite_text(text, name_re, name_map, own=None):
    """Return (new_text, count). own = (old_number, new_number, width) for 'Spec NNN' labels."""
    count = 0
    out = []
    for line in text.splitlines(keepends=True):
        if "Feature Branch" in line:
            out.append(line)
            continue

        def sub_name(m):
            nonlocal count
            count += 1
            return name_map[m.group(0)]

        line = name_re.sub(sub_name, line)
        if own:
            old_n, new_n, width = own

            def sub_label(m):
                nonlocal count
                if int(m.group(2)) != old_n:
                    return m.group(0)
                count += 1
                return f"{m.group(1)} {new_n:0{width}d}"

            line = re.sub(r"\b([Ss]pec) (\d+)\b", sub_label, line)
        out.append(line)
    return "".join(out), count


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--title", required=True)
    ap.add_argument("--number", type=int)
    ap.add_argument("--specs-dir", default="specs")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    specs = Path(a.specs_dir)
    specs.mkdir(parents=True, exist_ok=True)
    entries = []
    for d in specs.iterdir():
        m = PAT.match(d.name)
        if d.is_dir() and m:
            entries.append((int(m.group(1)), m.group(2), d, len(m.group(1))))
    width = max([3] + [e[3] for e in entries])

    # Step 1: de-duplicate. Sorted by (number, name); an entry whose number is not greater
    # than the previous one is bumped to previous + 1 (gaps are kept).
    plan = []  # [final_number, rest, dir, original_number]
    prev = 0
    for n, rest, d, _ in sorted(entries, key=lambda e: (e[0], e[1])):
        final = n if n > prev else prev + 1
        plan.append([final, rest, d, n])
        prev = final

    # Step 2: make room for the requested number.
    if a.number is None:
        number = prev + 1
    else:
        if a.number < 1:
            sys.exit("error: number must be >= 1")
        number = a.number
        for item in plan:
            if item[0] >= number:
                item[0] += 1

    target = specs / f"{number:0{width}d}-{slugify(a.title)}"
    if target.exists():
        sys.exit(f"error: {target} already exists")

    # Every move is upward and final numbers are unique, so going highest-first never collides.
    moves = []  # (old_dir, new_dir, old_number, new_number)
    for final, rest, d, orig in sorted(plan, key=lambda i: -i[0]):
        dst = specs / f"{final:0{width}d}-{rest}"
        if dst != d:
            moves.append((d, dst, orig, final))
    name_map = {d.name: dst.name for d, dst, _, _ in moves}
    own_by_dir = {d.name: (o, f, width) for d, _, o, f in moves}

    # Compute reference rewrites from the current file locations (before any rename).
    edits = []  # (current_path, new_text, count)
    outside = []  # (path, [old names mentioned])
    if name_map:
        name_re = build_name_regex(name_map)
        for root, dirs, files in os.walk(specs.parent if str(specs.parent) else "."):
            dirs[:] = [x for x in dirs if x not in SKIP_DIRS]
            for f in files:
                if not f.endswith(".md"):
                    continue
                p = Path(root) / f
                try:
                    text = p.read_text(encoding="utf-8")
                except (UnicodeDecodeError, OSError):
                    continue
                try:
                    rel = p.relative_to(specs)
                except ValueError:
                    found = sorted({m.group(0) for m in name_re.finditer(text)})
                    if found:
                        outside.append((p, found))
                    continue
                own = own_by_dir.get(rel.parts[0]) if len(rel.parts) > 1 else None
                new, c = rewrite_text(text, name_re, name_map, own)
                if c:
                    edits.append((p, new, c))

    if a.dry_run:
        rows = [(d.name, dst.name) for d, dst, _, _ in moves] + [("(new, empty)", target.name)]
        rows.sort(key=lambda r: r[1])
        w = max(len(r[0]) for r in rows)
        print(f"DRAFT: {len(moves)} rename(s), 1 new directory")
        print(f"{'CURRENT'.ljust(w)}  ->  NEW")
        for old, new in rows:
            print(f"{old.ljust(w)}  ->  {new}")
        print(f"REFERENCES: {sum(c for _, _, c in edits)} edit(s) in {len(edits)} .md file(s) under {specs}/")
        for p, _, c in sorted(edits):
            print(f"  {p} ({c})")
        if outside:
            print(f"NOT TOUCHED: {len(outside)} .md file(s) outside {specs}/ mention renamed specs")
            for p, found in sorted(outside):
                print(f"  {p}: {', '.join(found)}")
        print("(dry run, nothing changed)")
        return

    for d, dst, _, _ in moves:
        rename(d, dst)
    renamed_dirs = {d.name: dst.name for d, dst, _, _ in moves}
    for p, new, c in edits:
        rel = p.relative_to(specs)
        if rel.parts[0] in renamed_dirs:
            p = specs / renamed_dirs[rel.parts[0]] / Path(*rel.parts[1:])
        p.write_text(new, encoding="utf-8")
    target.mkdir()
    print(f"UPDATED {sum(c for _, _, c in edits)} reference(s) in {len(edits)} .md file(s)")
    for p, found in sorted(outside):
        print(f"NOT TOUCHED {p}: {', '.join(found)}")
    print(f"CREATED {target}")


if __name__ == "__main__":
    main()
