# 讓台灣人能用照片辨識：食物資料計畫

2026-12-06 用照片測試一餐晚餐（白飯、青蔥炒肉片、炒青花菜、紅燒油豆腐）時發現的問題，以及接下來的做法。

## 現況

- 目錄只有 USDA Foundation、Open Food Facts、瑞士資料庫（`FoodSource = 'usda' | 'off' | 'swiss' | 'user'`）。
  USDA Foundation 只有幾百筆，大多是生的原料，**沒有熟白飯**，也沒有台灣家常菜。
- AI 用英文名稱和 `searchTerms` 到目錄比對（`src/modules/ai/service.ts` 的 `matchCandidate`），
  prompt 要求組合菜只列一筆，而且不准 AI 給營養值（`src/modules/ai/schema.ts`）。
  所以青蔥炒肉片、紅燒油豆腐這類菜只會顯示「沒有符合的項目」。
- 已修正：白飯配到生米（200 g 算成 740 kcal，熟飯約 260）、「white」配到白葡萄柚汁。
  分支 `feat/photo-match-cooked`，上游 PR DuarteSantos8/openNutrition#40。
  修正後，目錄裡沒有熟白飯時，白飯會顯示「沒有符合的項目」。

## 下一步（照順序）

### 1. 匯入衛福部食藥署「食品營養成分資料庫」（最優先）

- 新增 `tfda` 來源：要改 `FoodSource`、加 migration，在 `scripts/import/` 新增匯入腳本。
  做法可以參考瑞士資料庫（`scripts/import/swiss-names.ts`，把多語名稱寫進 `foods.names` jsonb）。
- 中文名稱寫進 `names['zh-TW']`，英文名稱放 `name`，讓 AI 用英文名稱比對時也能找到。
  中文搜尋已經有 `src/modules/foods/terms-zh.ts`（在 `feat/i18n-zh-tw`）。
- 開工前要確認：資料集最新版的下載位置與格式、授權條款（政府資料開放授權條款）
  要求的標示方式，以及 `attribution` / `license` 欄位要填什麼。
- 上游收不收還不確定，依照 memory 的決定，先在上游開 Discussion 詢問。上游不收，就改成
  fork 專用分支（見 `docs/FORK.md`）。
- 驗收：照片裡的白飯能配到食藥署的熟白飯，油豆腐、豬肉片這類食材能配到對應項目。

### 2. 組合菜拆成食材

- 找不到符合的項目時，請 AI 把菜拆成食材和估計重量，例如青蔥炒肉片拆成豬肉片 60 g、
  青蔥 15 g、油 8 g，再逐項比對。畫面上把它們放在同一道菜底下。
- 要改 `schema.ts` 的 prompt 與 JSON schema、`matchCandidate` 的呼叫端和確認畫面。
- 建立在第 1 項之上：食材要能配得到，拆開才有意義。

### 3. 記住使用者的修正

- 使用者把「紅燒油豆腐」配到某個食物或自訂食物之後就記下來，下次分析時優先建議。

### 可選

- 匯入 USDA FNDDS 或 SR Legacy：公有領域資料，有熟米飯、熟麵和許多混合菜，可以和食藥署資料互補。
- 找不到符合項目時，讓 AI 給一個標明「AI 估計」的熱量。這違反上游不讓 AI 給營養值的原則，
  只適合放在 fork 專用分支。
