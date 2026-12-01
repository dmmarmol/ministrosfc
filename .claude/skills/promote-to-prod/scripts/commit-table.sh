#!/usr/bin/env bash
# Markdown table of every commit a release PR brings into main: hash, description, link.
#
# Usage: commit-table.sh <base> <head>      e.g. commit-table.sh origin/main release/0.19.0
#
# Merge commits are left out (the "merge main into the release branch" commit says nothing about
# the release). The links only resolve once the commits are pushed, so push the branch first.
set -euo pipefail

base="${1:?usage: commit-table.sh <base> <head>}"
head="${2:?usage: commit-table.sh <base> <head>}"

# github.com/<owner>/<repo> from either an ssh or an https remote
url="$(git remote get-url origin)"
slug="$(printf '%s' "$url" | sed -E 's#^(git@github\.com:|https://github\.com/)##; s#\.git$##')"
base_url="https://github.com/$slug/commit"

echo "| Hash | Description | Link |"
echo "| --- | --- | --- |"
git log --no-merges --reverse --format='%H%x09%h%x09%s' "$base..$head" | while IFS=$'\t' read -r full short subject; do
  subject="${subject//|/\\|}"
  echo "| \`$short\` | $subject | [commit]($base_url/$full) |"
done
