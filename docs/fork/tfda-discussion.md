# Upstream Discussion (Ideas) for the TFDA import

Posted on 2026-12-06 as https://github.com/DuarteSantos8/openNutrition/discussions/42 (category: Ideas).
Title and body below. The Chinese terms are the dataset's own names.

---

**Title:** Would you take a Taiwan Food Nutrient Database importer (like the Swiss one)?

Hi! I run openNutrition for my family in Taiwan. Photo logging works well for Western plates, but a typical
Taiwanese dinner (white rice, stir-fried pork slices, broccoli, braised fried tofu) mostly ends in "no match":
the bundled USDA Foundation foods have no cooked white rice and few Asian staples.

Taiwan's Food and Drug Administration publishes the **Taiwan Food Nutrient Database** (食品營養成分資料集) as open
data: about 2 200 generic foods, per 100 g, around 100 nutrients, updated every three months.

- Download: https://data.gov.tw/dataset/8543 (CSV in a ZIP, one row per food and nutrient)
- Licence: Open Government Data License, version 1.0 (https://data.gov.tw/license). Free use including
  commercial, on condition of a fixed attribution notice (agency, year, dataset name and version, a release
  statement and the licence link).
- About 1 770 foods have an English name, so the photo match (which searches in English) finds them; the
  Chinese name would go into `names['zh-TW']`.

I have a working importer on a branch, modelled on the Swiss one:

- a new source `tfda` (no migration: `source` is a text column), `src/modules/sources/tfda.ts`,
  `scripts/import/tfda.ts`, `npm run import:tfda -- 20_2.csv`
- every record keeps the licence's attribution notice; nothing is bundled except six foods in a test fixture
- energy from "修正熱量" (fibre at 2 kcal/g), total carbohydrate like USDA, estimates flagged
- the "good sources of a nutrient" list treats its whole-food groups like the Swiss ones
- unit and integration tests (white rice in a photo finds cooked rice, fried tofu finds oil-fried bean curd)

Would you be open to a PR for this? If you would rather keep the catalogue to the current sources, that is
fine too, and I will keep it on my fork.
