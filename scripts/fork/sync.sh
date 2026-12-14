#!/usr/bin/env bash
# Syncs this fork with upstream and rebuilds the tw deploy branch. See docs/FORK.md.
#
#   scripts/fork/sync.sh            sync, rebuild tw, run typecheck and tests
#   scripts/fork/sync.sh --no-test  sync and rebuild only
#
# Touches local branches only and never pushes. Stops on a rebase conflict, leaving the branch as it was.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
run_tests=1
[[ "${1:-}" == "--no-test" ]] && run_tests=0

if ! git diff --quiet || ! git diff --cached --quiet; then
  echo "The working tree has uncommitted changes; commit or stash them first." >&2
  exit 1
fi
git remote get-url upstream >/dev/null 2>&1 || git remote add upstream https://github.com/DuarteSantos8/openNutrition.git

start=$(git branch --show-current)
trap 'git checkout -q "$start" 2>/dev/null || true' EXIT

echo "== Fetching upstream and origin"
git fetch -q upstream --tags --prune
git fetch -q origin --prune

echo "== Moving main to upstream/main (fast-forward only)"
git checkout -q main
git merge -q --ff-only upstream/main

# The branch list lives on fork/base; the copy there is the one that counts.
# Each line is "branch [base]": a second column means the branch is stacked on an earlier feature branch.
entries=$(git show fork/base:.fork/branches | sed 's/#.*//' | awk 'NF')

# Record each feature branch's tip before rebasing; stacked branches use it to move only their own commits
old_tips=""
while read -r b _; do
  [[ -z "$b" ]] && continue
  tip=$(git rev-parse -q --verify "refs/heads/$b" || true)
  old_tips+="$b $tip"$'\n'
done <<<"$entries"
old_tip() { awk -v b="$1" '$1 == b { print $2 }' <<<"$old_tips"; }

rebase_onto_upstream() {
  local b=$1
  if ! git rebase -q upstream/main "$b"; then
    git rebase --abort
    echo "!! $b conflicts when rebased onto upstream/main; aborted. Resolve by hand: git rebase upstream/main $b" >&2
    exit 2
  fi
}

# Stacked branch: move only the commits old-base-tip..branch onto the rebased base
rebase_onto_base() {
  local b=$1 base=$2 old
  old=$(old_tip "$base")
  if ! git rebase -q --onto "$base" "$old" "$b"; then
    git rebase --abort
    echo "!! $b conflicts when rebased onto $base; aborted. Resolve by hand: git rebase --onto $base $old $b" >&2
    exit 2
  fi
}

echo "== rebase fork/base"
rebase_onto_upstream fork/base

included=()
seen=" "
while read -r b base; do
  [[ -z "$b" ]] && continue
  if ! git rev-parse -q --verify "refs/heads/$b" >/dev/null; then
    echo "!! .fork/branches lists $b, but there is no such local branch" >&2
    exit 2
  fi
  if [[ -n "$base" ]]; then
    if [[ "$seen" != *" $base "* ]]; then
      echo "!! $b is stacked on $base, but $base is not listed before it" >&2
      exit 2
    fi
    rebase_onto_base "$b" "$base"
  else
    rebase_onto_upstream "$b"
  fi
  seen+="$b "
  # Once upstream merges it, the rebase drops the commits already upstream and the branch has none of its own
  if [[ -z "$(git log --oneline "${base:-upstream/main}".."$b")" ]]; then
    echo "-- $b is upstream now; remove it from .fork/branches"
    continue
  fi
  included+=("$b")
done <<<"$entries"

prev_tw=$(git rev-parse -q --verify refs/heads/tw || true)
echo "== Rebuilding tw: upstream/main + fork/base + ${included[*]:-(no feature branches)}"
git checkout -q -B tw upstream/main
git merge -q --no-ff --no-edit fork/base -m "tw: fork/base"
for b in ${included[@]+"${included[@]}"}; do
  if ! git merge -q --no-ff --no-edit "$b" -m "tw: $b"; then
    git merge --abort
    echo "!! $b conflicts with an earlier branch; tw was not built. Make the two branches agree, then run again." >&2
    exit 2
  fi
done

if (( run_tests )); then
  echo "== Checking tw"
  if [[ ! -d node_modules || -z "$prev_tw" ]] || ! git diff --quiet "$prev_tw" HEAD -- package-lock.json; then npm ci --no-audit --no-fund; fi
  [[ -f src/i18n/zh-Hant.ts ]] && npx tsx scripts/fork/missing-keys.ts
  npm run typecheck
  npm test
fi

echo "== Done. tw = $(git rev-parse --short tw), upstream = $(git rev-parse --short upstream/main) $(git describe --tags --abbrev=0 upstream/main 2>/dev/null || true)"
echo "   Feature branches were rebased; to update the PR branches on GitHub, push --force-with-lease yourself."
