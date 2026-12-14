# Photo recognition that works for Taiwanese meals: a food data plan

Problems found on 2026-12-06 while testing a photo of one dinner (white rice, stir-fried pork slices with
scallion, stir-fried broccoli, braised fried tofu), and what to do next.

## State on 2026-12-06

- The catalogue only has USDA Foundation, Open Food Facts and the Swiss database
  (`FoodSource = 'usda' | 'off' | 'swiss' | 'user'`). USDA Foundation has only a few hundred foods, mostly raw
  ingredients, with **no cooked white rice** and no Taiwanese home cooking.
- The AI matches against the catalogue by English name and `searchTerms` (`matchCandidate` in
  `src/modules/ai/service.ts`). The prompt asks for a composite dish as a single item and forbids the AI from
  giving nutrient values (`src/modules/ai/schema.ts`). So dishes like stir-fried pork with scallion or braised
  fried tofu only show "no match".
- Fixed: white rice matched dry rice (200 g counted as 740 kcal, cooked rice is about 260), and "white" matched
  white grapefruit juice. Upstream PR DuarteSantos8/openNutrition#40, released in v0.3.1. After the
  fix, white rice shows "no match" when the catalogue has no cooked white rice.

## Next steps (in order)

### 1. Import the Taiwan FDA Food Nutrient Database (top priority)

Status: the importer (`npm run import:tfda`) is upstream since v0.3.2 (Discussion #42, PR #48). The data was
imported into the mac-mini database on 2026-12-09 (2,213 foods). The points below are the original plan.

- Add a `tfda` source: change `FoodSource`, add a migration, add an import script under `scripts/import/`.
  The Swiss database is a model (`scripts/import/swiss-names.ts` writes multilingual names into the
  `foods.names` jsonb).
- Write the Chinese name to `names['zh-TW']` and the English name to `name`, so the AI's English-name match
  finds it too. Chinese search already exists in `src/modules/foods/terms-zh.ts` (upstream since v0.3.2).
- Before starting, confirm: where and in what format the latest dataset is published, the attribution the
  licence (Open Government Data License) requires, and what goes into the `attribution` / `license` fields.
- Whether upstream will take it is uncertain; as decided, ask upstream in a Discussion first. If upstream
  declines, make it a fork-only branch (see `docs/FORK.md`).
- Acceptance: white rice in a photo matches the TFDA cooked white rice; ingredients like fried tofu and pork
  slices match their entries.

### 2. Split composite dishes into ingredients

Status: dropped on 2026-12-14. Upstream PRs #102, #103 and #104 (for issue #69) work on the same problem, so we
follow those instead. Our version was implemented on `feat/dish-ingredients`; the branch is kept locally, never
pushed, and no PR is planned. Its design stays for reference:
[dish-ingredients-design.md](dish-ingredients-design.md).

- When nothing matches, ask the AI to split the dish into ingredients with estimated weights, for example
  stir-fried pork with scallion into pork slices 60 g, scallion 15 g, oil 8 g, then match each one. Show them
  together under the same dish on screen.
- Changes: the prompt and JSON schema in `schema.ts`, the callers of `matchCandidate`, and the confirm screen.
- Builds on item 1: splitting only helps if the ingredients can be matched.

### 3. Remember the user's corrections

- Once the user matches "braised fried tofu" to a food or a custom food, remember it and suggest it first in
  the next analysis.

### Optional

- Import USDA FNDDS or SR Legacy: public domain, with cooked rice, cooked noodles and many mixed dishes;
  complements the TFDA data.
- When nothing matches, let the AI give a calorie value labelled "AI estimate". This breaks upstream's rule that
  the AI never gives nutrient values, so it only fits a fork-only branch.
