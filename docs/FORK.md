# 這個 fork 怎麼跟上游保持同步

這份文件只放在 `fork/base` 分支，不送回上游。上游是
[DuarteSantos8/openNutrition](https://github.com/DuarteSantos8/openNutrition)，還在快速開發中：
`src/i18n/en.ts` 一週會改好幾次，大型 PR 常常同時改動所有語系檔。

## 原則

**能送回上游的，盡快送回上游。** 上游的 CONTRIBUTING 規定新字串要加進每個語系檔，zh-TW
合併之後，作者新增字串時就會一起補上。fork 自己留的改動越少，同步越輕鬆。

## 分支

| 分支 | 內容 | 怎麼更新 |
|---|---|---|
| `main` | 上游 `main` 的鏡像，不在上面 commit | 只做 fast-forward |
| `feat/*` | 要送回上游的功能，一個分支一個 PR | rebase 到 `upstream/main` |
| `fork/base` | 只屬於這個 fork 的東西：這份文件、`scripts/fork/`、`.fork/branches` | rebase 到 `upstream/main` |
| `tw` | mac-mini 部署用，由腳本產生，不要手動改 | 每次同步都重建 |

`tw` = `upstream/main` + `fork/base` + `.fork/branches` 列出的功能分支。

部署基準跟著上游 `main` 走，沒有固定在發版 tag 上：功能分支都是從 `main` 開出來的，合進 tag
也會帶進 tag 之後的 commit。上游的 `main` 本身就是作者的 beta 版本，CI 要全綠才會合併。

## 每週同步

```bash
scripts/fork/sync.sh
```

腳本依序做這些事，只動本機分支，不會 push：

1. 抓 `upstream` 與 `origin`，`main` fast-forward 到 `upstream/main`。
2. 把 `fork/base` 和每個功能分支 rebase 到 `upstream/main`。有衝突就還原並停下來。
3. 已經被上游合併的功能分支會提示你從 `.fork/branches` 移除。
4. 重建 `tw`，跑 `missing-keys.ts`、`npm run typecheck`、`npm test`。

### 上游新增了英文字串

`typecheck` 會因為 `zh-TW.ts` 缺 key 而失敗。`missing-keys.ts` 會印出缺少的 key 和英文原文，
翻好後補進功能分支（PR 合併後就補在新的 PR 裡），再重跑腳本。

```bash
npx tsx scripts/fork/missing-keys.ts
```

### rebase 有衝突

最常衝突的檔案：`src/i18n/locales.ts`、`src/modules/foods/terms.ts`、`src/modules/foods/text.ts`、
`src/modules/account/service.ts`。中文詞表刻意放在獨立的 `terms-zh.ts`，就是為了少碰這些檔案。

```bash
git rebase upstream/main feat/i18n-zh-tw   # 解完衝突後 git rebase --continue
scripts/fork/sync.sh
```

### 更新 GitHub 上的 PR 分支

功能分支 rebase 過，push 要用 `--force-with-lease`（自己確認後再執行）：

```bash
git push --force-with-lease origin feat/i18n-zh-tw
```

## mac-mini 更新

Docker image 啟動時會自動跑資料庫 migration（`AUTO_MIGRATE=true`），沒辦法退回去，所以：

1. 先照 [backup-restore.md](backup-restore.md) 備份資料庫。
2. 在 `tw` 上 `docker compose build && docker compose up -d`。
3. 打開 app 看一下今天頁和搜尋。

## 新增功能分支

1. 從 `upstream/main` 開 `feat/<名稱>`。
2. 把分支名稱加進 `fork/base` 的 `.fork/branches`，commit。
3. 跑 `scripts/fork/sync.sh`。

### 疊在其他功能分支上的分支

要用到 `zh-TW.ts` 這類還沒進上游的檔案時（例如 `feat/photo-context` 的中文字串），從那個功能分支開新分支，
並在 `.fork/branches` 寫成兩欄，底層分支要列在前面：

```
feat/i18n-zh-tw
feat/photo-context feat/i18n-zh-tw
```

腳本會先 rebase 底層分支，再用 `git rebase --onto` 只把疊層分支自己的 commit 搬到新的底層上，
底層改過的 commit 不會在疊層分支留下舊版本。

只屬於這個 fork、不打算送回上游的東西（例如台灣食藥署資料匯入如果上游不收），直接 commit 在
`fork/base`。
