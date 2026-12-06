#!/usr/bin/env bash
# 把這個 fork 跟上游同步，並重建 tw 部署分支。說明見 docs/FORK.md。
#
#   scripts/fork/sync.sh            同步、重建 tw、跑 typecheck 與測試
#   scripts/fork/sync.sh --no-test  只同步與重建
#
# 只改本機分支，不 push。rebase 有衝突時會停下來，分支保持原樣。
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
run_tests=1
[[ "${1:-}" == "--no-test" ]] && run_tests=0

if ! git diff --quiet || ! git diff --cached --quiet; then
  echo "工作目錄有未 commit 的改動，請先 commit 或 stash。" >&2
  exit 1
fi
git remote get-url upstream >/dev/null 2>&1 || git remote add upstream https://github.com/DuarteSantos8/openNutrition.git

start=$(git branch --show-current)
trap 'git checkout -q "$start" 2>/dev/null || true' EXIT

echo "== 抓上游與 origin"
git fetch -q upstream --tags --prune
git fetch -q origin --prune

echo "== main 對齊 upstream/main（只允許 fast-forward）"
git checkout -q main
git merge -q --ff-only upstream/main

# 分支清單放在 fork/base，以 fork/base 上的版本為準。
# 每行「分支 [底層分支]」：有第二欄的是疊在前面某個功能分支上的分支。
entries=$(git show fork/base:.fork/branches | sed 's/#.*//' | awk 'NF')

# rebase 前先記下每個功能分支原本的頂端，疊層分支要用它來只搬自己的 commit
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
    echo "!! $b rebase 到 upstream/main 時有衝突，已還原。請手動處理：git rebase upstream/main $b" >&2
    exit 2
  fi
}

# 疊層分支：只把 底層分支舊頂端..分支 這段 commit 搬到 rebase 後的底層分支上
rebase_onto_base() {
  local b=$1 base=$2 old
  old=$(old_tip "$base")
  if ! git rebase -q --onto "$base" "$old" "$b"; then
    git rebase --abort
    echo "!! $b rebase 到 $base 時有衝突，已還原。請手動處理：git rebase --onto $base $old $b" >&2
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
    echo "!! .fork/branches 列了 $b，但本機沒有這個分支" >&2
    exit 2
  fi
  if [[ -n "$base" ]]; then
    if [[ "$seen" != *" $base "* ]]; then
      echo "!! $b 疊在 $base 上，但 $base 沒有列在它前面" >&2
      exit 2
    fi
    rebase_onto_base "$b" "$base"
  else
    rebase_onto_upstream "$b"
  fi
  seen+="$b "
  # 上游合併後，rebase 會丟掉已經在上游的 commit，分支就沒有自己的 commit 了
  if [[ -z "$(git log --oneline "${base:-upstream/main}".."$b")" ]]; then
    echo "-- $b 已在上游，可以從 .fork/branches 移除"
    continue
  fi
  included+=("$b")
done <<<"$entries"

prev_tw=$(git rev-parse -q --verify refs/heads/tw || true)
echo "== 重建 tw：upstream/main + fork/base + ${included[*]:-（無功能分支）}"
git checkout -q -B tw upstream/main
git merge -q --no-ff --no-edit fork/base -m "tw: fork/base"
for b in ${included[@]+"${included[@]}"}; do
  if ! git merge -q --no-ff --no-edit "$b" -m "tw: $b"; then
    git merge --abort
    echo "!! $b 跟前面的分支有衝突，tw 沒有建好。先把兩個分支調整到不衝突再重跑。" >&2
    exit 2
  fi
done

if (( run_tests )); then
  echo "== 檢查 tw"
  if [[ ! -d node_modules || -z "$prev_tw" ]] || ! git diff --quiet "$prev_tw" HEAD -- package-lock.json; then npm ci --no-audit --no-fund; fi
  [[ -f src/i18n/zh-TW.ts ]] && npx tsx scripts/fork/missing-keys.ts
  npm run typecheck
  npm test
fi

echo "== 完成。tw = $(git rev-parse --short tw)，上游 = $(git rev-parse --short upstream/main) $(git describe --tags --abbrev=0 upstream/main 2>/dev/null || true)"
echo "   功能分支被 rebase 過；要更新 GitHub 上的 PR 分支，請自己 push --force-with-lease。"
