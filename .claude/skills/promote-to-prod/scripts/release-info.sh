#!/usr/bin/env bash
# Reads what is about to be promoted and checks the preconditions, without changing anything.
#
# Usage: release-info.sh [ref]        (default: origin/develop; run `git fetch origin --tags` first)
#
# Prints key=value lines:
#   version              newest versioned heading of CHANGELOG.md on <ref> (never [Unreleased])
#   package_version      "version" of package.json on <ref>
#   unreleased_bullets   bullets still under [Unreleased] (should be 0 for a cut release)
#   branch / tag         release/<version> and v<version>
#   branch_local|remote  yes/no: does the release branch already exist?
#   tag_local|remote     where the tag points (short sha) or "none"
#   changelog_on_main    yes if origin/main already has this version heading (nothing to promote)
set -euo pipefail

ref="${1:-origin/develop}"

changelog="$(git show "$ref:CHANGELOG.md")"
version="$(printf '%s\n' "$changelog" | sed -n 's/^## \[\([0-9][^]]*\)\].*/\1/p' | head -n1)"
package_version="$(git show "$ref:package.json" | sed -n 's/^ *"version": *"\([^"]*\)".*/\1/p' | head -n1)"
unreleased_bullets="$(printf '%s\n' "$changelog" | awk '/^## \[Unreleased\]/{f=1;next} /^## \[/{f=0} f' | grep -c '^- ' || true)"

if [[ -z "$version" ]]; then
  echo "error=no versioned heading found in CHANGELOG.md on $ref" >&2
  exit 1
fi

branch="release/$version"
tag="v$version"

branch_local="no";  git show-ref --verify --quiet "refs/heads/$branch" && branch_local="yes"
branch_remote="no"; git show-ref --verify --quiet "refs/remotes/origin/$branch" && branch_remote="yes"

tag_local="none"
if git show-ref --verify --quiet "refs/tags/$tag"; then
  tag_local="$(git rev-parse --short "$tag^{commit}")"
fi
tag_remote="$(git ls-remote --tags origin "refs/tags/$tag" "refs/tags/$tag^{}" 2>/dev/null | awk 'END{print $1}' | cut -c1-7 || true)"
tag_remote="${tag_remote:-none}"

changelog_on_main="no"
if git show origin/main:CHANGELOG.md 2>/dev/null | grep -q "^## \[$version\]"; then
  changelog_on_main="yes"
fi

cat <<OUT
version=$version
package_version=$package_version
unreleased_bullets=$unreleased_bullets
branch=$branch
tag=$tag
branch_local=$branch_local
branch_remote=$branch_remote
tag_local=$tag_local
tag_remote=$tag_remote
changelog_on_main=$changelog_on_main
OUT
