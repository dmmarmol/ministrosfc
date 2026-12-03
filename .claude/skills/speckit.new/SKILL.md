---
name: speckit.new
description: Create a new, empty spec directory `specs/NNN-title/` for spec-kit. Optionally takes a spec number; if that number is already taken, every existing spec numbered >= it is renamed up by one (e.g. 031-foo -> 032-foo) so the new spec slots in without collisions. Also repairs existing specs that share the same number by putting them one after the other, and rewrites references to renamed specs inside the specs' *.md files so none go stale. Without a number, it uses the highest existing spec number + 1. Use whenever the user runs /speckit.new or asks to "create/add/reserve a new spec folder", "insert a spec at number N", or "make room for spec N" - before /speckit.specify, or when a spec has to be inserted ahead of existing ones.
---

# speckit.new

Creates an empty `specs/NNN-title/` directory and, when asked to insert at an occupied number, shifts the later specs up so numbering stays unique. The renaming is done by a script rather than by hand because it must run highest-number-first to avoid collisions, and a mistake there is easy to make.

## Inputs

Parse the user's arguments:
- **number** (optional): a positive integer, e.g. `12` or `031`.
- **title** (required): free text, e.g. `add match reports`. The script slugifies it (lowercase, hyphens). If the user gave no title, ask for one; don't invent it.

Examples: `/speckit.new 12 add match reports` · `/speckit.new add match reports`

## Steps

1. Run a dry run from the repo root. It prints a `DRAFT` table (current name -> new name, ascending, with the new directory marked `(new, empty)`), a `REFERENCES` summary of the .md edits it would make, and a `NOT TOUCHED` list:
   ```bash
   python3 .claude/skills/speckit.new/scripts/new_spec.py --title "<title>" [--number <N>] --dry-run
   ```
2. Always show the user the draft (paste the table and the `REFERENCES` summary in your reply) before applying anything. If it contains renames, say how many and flag notable ones (e.g. the spec of the current git branch). Apply only after the user confirms; when the draft has no renames and just creates the directory, you may proceed directly.
3. Run the same command without `--dry-run`.
4. Report the created path and every rename (old -> new).
5. Warn about what the script does *not* touch, using its `NOT TOUCHED` output: `.md` files outside `specs/` (README, docs, `CHANGELOG.md`, ...) that mention renamed specs, plus git branch names (e.g. `feat/031-...`). Offer to update the outside-`specs/` ones; do not do so unprompted.

## Behavior notes

- Directories only: files directly in `specs/` (like `SPECS.md.log`) are ignored.
- Only directories named `<digits>-<name>` count as specs.
- Duplicate numbers are repaired on every run, with or without a number: specs sharing a number are put one after the other (alphabetical order, which is arbitrary but stable), bumping only as many as needed, and later specs shift up to keep numbers unique. E.g. `031-a, 031-b, 032-c` -> `031-a, 032-b, 033-c`. Gaps in numbering are left alone.
- Uses `git mv` for tracked directories, falling back to a plain move for untracked ones. Nothing is committed; leave that to the `git-commit` skill.
- The new directory is intentionally empty (git won't track it until `/speckit.specify` or the user adds files).
- Reference rewriting (applies to every `*.md` under `specs/`, including subfolders like `contracts/`, and happens in the same run as the renames):
  - Full directory names are replaced wherever they appear: `specs/030-foo/spec.md`, `../030-foo/plan.md`, plain `030-foo`. Matching is on the whole name, so `030-foo-extra` is never half-rewritten.
  - Inside a renamed spec's own files, `Spec 019`-style labels carrying its old number follow the new number. Labels in other files are left alone because a bare number can't be mapped reliably (numbers were not unique before the repair).
  - Branch references stay as they were because the git branch does not change: `feat/030-foo`, `fix/...`, `chore/...`, and any `Feature Branch` line.
  - The `DRAFT` dry run reports how many edits would be made per file; review it before confirming.
- Zero-padding follows the existing width (3 digits).
