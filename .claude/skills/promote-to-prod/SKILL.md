---
name: promote-to-prod
description: "Promote a release that is already cut on develop to production through a `release/<version>` branch: branch from develop, make it conflict-free against main, deploy it to DEV and validate, open a squash PR to main (after confirmation) whose description lists every commit with hash, description and link, and, after the merge, tag main with the CHANGELOG version and sync develop. Use this whenever the user wants to ship, promote, deploy or release to production or prod, 'cut a release branch', 'release/x.y.z', 'go to main', 'deploy the release to dev first', or 'open the release PR', even if they do not name this skill. Do not use it to bump the version, write the changelog or tag the release commit on develop: that is the `create-release` skill, which must have run first."
argument-hint: "Optional: the version to promote (default: newest version in CHANGELOG.md), or 'merged' to run the post-merge steps"
---

# Promote to prod

`create-release` cuts a version on `develop` (bumps `package.json`, writes the changelog entry). This skill takes that version the rest of the way: a `release/<version>` branch, a DEV deployment to validate it, a squash PR into `main`, and, once the PR is merged, the tag and the `develop` sync.

The shape matters because of how this repo deploys. `Deploy` runs on a push to `main` (production), on a push to `develop` (DEV) and on a manual dispatch (DEV from any branch, production only from `main`). A release branch can therefore be proven on DEV before anything reaches `main`, and merging to `main` is the production deploy. Nothing here merges a PR or pushes to `main`: the user presses the merge button.

## Ground rules

- **Gates.** Pushing a branch, dispatching a deploy, opening the PR, pushing a tag and pushing `develop` are outward-facing. Ask before each, once, with what will happen. A "yes" covers that step only.
- **Squash merge.** The PR is squashed, so `main` gets one new commit and the branch's commits never appear there. That is why the tag goes on the squash commit after the merge (Phase 5), not on the branch, and why `develop` must take `main` back afterwards.
- **Identity.** The repo is public and a squash carries commit messages and the PR text into `main`. Before any push or `gh` call, `gh auth status` must show the account that owns the `origin` remote as the active one and `git config user.email` must be the repo's personal address. If not, stop and ask the user to run `! gh auth switch --user <owner>`; never switch accounts yourself and never write an enterprise account or work email anywhere (branch, tag, commit, PR, file).
- **No force, no history rewrites.** If a tag already exists on the remote at another commit, show it and let the user decide; moving a published tag is theirs to run.

## Phase 0 — Preflight (read-only)

```bash
git fetch origin --tags --prune
git status --short                       # must be empty; otherwise ask what to do with the changes
.claude/skills/promote-to-prod/scripts/release-info.sh        # reads origin/develop
```

The version comes from the **newest versioned heading of `CHANGELOG.md`** on `origin/develop` (never `[Unreleased]`); a user-given version overrides it only if that heading exists. Then check, and stop with a clear message on the first failure:

| Check | If it fails |
| --- | --- |
| `package_version` equals `version` | The release commit is incomplete: run `create-release`. |
| `unreleased_bullets` is `0` | Work on develop is not part of any version yet. Tell the user and offer `create-release`; promoting now would ship it unlabeled. |
| `changelog_on_main` is `no` | `main` already has this version: nothing to promote. |
| `branch_local` / `branch_remote` are `no` | The branch exists: ask whether to resume it (switch to it and skip to the first unfinished phase) or abort. Never recreate it over existing work. |
| Identity check from the rules above | Stop. |

Also report `tag_local` / `tag_remote`. A tag that already exists is fine at this point (create-release makes one), but note where it points: if it is not on `origin/develop`'s history it will need the Phase 5 decision.

Finally list what production will receive, so the user sees the scope before anything is created:

```bash
.claude/skills/promote-to-prod/scripts/commit-table.sh origin/main origin/develop
git diff --name-only origin/main...origin/develop -- 'packages/cms/prisma/migrations/*'
```

Database migrations run automatically on deploy and are never reverted automatically (`docs/guides/DEPLOYMENT.md`), so any migration in that list must be called out to the user now and again in the PR.

## Phase 1 — Create the branch and make it conflict-free

```bash
git switch -c release/<version> origin/develop
```

Then bring `main` in, because after earlier squash merges `main` holds commits whose content is already on `develop` under other hashes, and the next squash PR conflicts if they overlap:

```bash
git merge-base --is-ancestor origin/main HEAD && echo "main is already contained"   # nothing to do
git merge-tree --write-tree origin/main HEAD >/dev/null && echo "clean"              # dry run
git merge origin/main -m "chore(release): merge main into release/<version>"       # only if not contained
```

- On conflicts, list the files, resolve them with the user (the release branch must end up with develop's intended content), and commit. Do not use `-X ours/theirs` blindly: it silently drops one side.
- Prove the result: `git merge-tree --write-tree origin/main HEAD` must report no conflicts, and `git diff --stat origin/main...HEAD` should look like the commit list from Phase 0.
- Run the checks locally before spending a deployment on them: `npm run test:all` and `npm run build:all`. Lint fails on pre-existing errors in this repo; compare with the baseline rather than treating those as new. If tests fail, stop: a release branch is not fixed here, the fix belongs on `develop` (then restart the phase) unless the user says otherwise.

## Phase 2 — Push the branch and deploy it to DEV (gate)

Ask: "Push `release/<version>` and deploy it to DEV (`ministrosfc-cms-dev`, `ministrosfc-frontend-dev`)? DEV will run this code until the next push to develop."

```bash
git push -u origin release/<version>
gh workflow run deploy.yml --ref release/<version> -f environment=development -f apps=both
gh run list --workflow deploy.yml --branch release/<version> --limit 1 --json databaseId,status,url
gh run watch <databaseId> --exit-status
```

Use `apps=both`: a dispatch ignores change detection, and a release should be proven whole. The workflow tests, deploys the CMS (migrations run as its release command), smoke-tests, deploys the frontend and smoke-tests again; a failed smoke test restores the previous image on its own. If the run fails, stop, summarize the failing job (`gh run view <id> --log-failed`) and do not open a PR. If the dispatch is refused because the `development` environment only allows certain branches, tell the user; it is a GitHub setting they own.

## Phase 3 — Validate on DEV

A green run proves the app boots and answers, not that the release behaves. Give the user the DEV addresses (`https://ministrosfc-frontend-dev.fly.dev`, API `https://ministrosfc-cms-dev.fly.dev`), the list of user-facing changes from the CHANGELOG entry to check, and any migration to verify. If they want it, drive the checks in Claude in Chrome against DEV (read-only on data, clean up anything you create). Wait for an explicit "DEV is fine" before Phase 4.

## Phase 4 — Open the PR to main (gate)

Build the body from the CHANGELOG entry and the commit table, with the branch already pushed so the links resolve:

```bash
.claude/skills/promote-to-prod/scripts/commit-table.sh origin/main release/<version>
```

- **Title:** `chore(release): <version>`. The squash commit takes the PR title, so keep it in this form.
- **Body:**

```markdown
# Release <version>

## Summary
<the Summary paragraph of the CHANGELOG entry>

## Changes
<the Added / Changed / Fixed bullets of the CHANGELOG entry, unchanged>

## Validation
- DEV deploy: <link to the Deploy run> (<result>)
- <what the user validated, in one line>

## Migrations
<each new migration with a one-line effect, or "None">

## Included commits
<the table from commit-table.sh: hash, description, link>
```

Show the title, body, base (`main`) and head, and ask for confirmation. Before creating, check that no commit being promoted carries a different author email than the repo's personal one (`git log --format=%ae origin/main..HEAD | sort -u`) and that the body mentions no account or email beyond the personal one. Then:

```bash
gh pr create --base main --head release/<version> --title "chore(release): <version>" --body-file <scratchpad file>
```

Report the URL and tell the user to merge with **Squash and merge**. Stop there. Do not merge, enable auto-merge or touch `main`.

## Phase 5 — After the merge (when the user says it is merged)

Merging deployed production. Then:

1. `git fetch origin --tags`; find the squash commit with `gh pr view <n> --json mergeCommit,state` and confirm `state` is `MERGED` and `origin/main` points at it.
2. **Tag (gate).** The tag is `v<version>` on that squash commit, annotated: `git tag -a v<version> <sha> -m "Release v<version>"`, then `git push origin v<version>`. If `v<version>` already exists locally only, it is safe to replace it with the correct one. If it exists on the remote at another commit (the usual case after `create-release` pushed it), do not move it yourself: show both commits, say that moving a published tag needs `git push --force origin v<version>`, and hand that command to the user.
3. **Production check.** `gh run list --workflow deploy.yml --branch main --limit 1`, watch it, and report the result and the job summary (what shipped).
4. **Sync develop (gate).** So the next release branch starts conflict-free: `git switch develop && git pull --ff-only origin develop && git merge origin/main`. The content already matches, so this should be trivial; resolve any conflict with the user. Ask before `git push origin develop` (it triggers a DEV deploy).
5. Offer to delete the merged branch (`git branch -d release/<version>` and `git push origin --delete release/<version>`) and ask before the remote deletion.

## Report

End each run with where things stand: version, branch, DEV run and result, PR URL (or "not opened"), tag and where it points, and the next step the user must take. Be explicit about anything skipped or left for them.
