-- Search keys now keep Han characters (src/modules/foods/text.ts). Before, the key dropped them as
-- punctuation, so a food or supplement named only in Chinese had no search text, and "雞胸肉" found nothing.
-- For the rows whose name, brand or names contain Han characters but whose search_text has none, put the
-- new key of name, brand and names in front of their search_text, once. In front, so the 2,000-character
-- cap trims the old key, never the new words. The SQL mirrors searchKey: NFD, combining marks stripped,
-- lowercase, ß to ss, đ (and an Đ a C-locale lower() leaves) to d, everything but a-z 0-9 % . , + space and Han turned into spaces. Rows already
-- written with Han in their key are left alone. Run it with the app stopped (the image's AUTO_MIGRATE does
-- that on start), as 0018: docs/backup-restore.md, Upgrades.
UPDATE "foods"
SET "search_text" = left(btrim(btrim(regexp_replace(regexp_replace(translate(replace(lower(regexp_replace(normalize(concat_ws(' ', "name", "brand", (SELECT string_agg(v, ' ') FROM jsonb_each_text("names") AS t(k, v))), NFD),
    '[̀-ͯ]', '', 'g')), 'ß', 'ss'), 'đĐ', 'dd'),
    '[^a-z0-9%.,+ 々㐀-䶿一-鿿]+', ' ', 'g'), '[[:space:]]+', ' ', 'g')) || ' ' || "search_text"), 2000)
WHERE concat_ws(' ', "name", "brand", "names"::text) ~ '[々㐀-䶿一-鿿]'
  AND "search_text" !~ '[々㐀-䶿一-鿿]';
--> statement-breakpoint
UPDATE "supplements"
SET "search_text" = left(btrim(btrim(regexp_replace(regexp_replace(translate(replace(lower(regexp_replace(normalize(concat_ws(' ', "name", "brand"), NFD),
    '[̀-ͯ]', '', 'g')), 'ß', 'ss'), 'đĐ', 'dd'),
    '[^a-z0-9%.,+ 々㐀-䶿一-鿿]+', ' ', 'g'), '[[:space:]]+', ' ', 'g')) || ' ' || "search_text"), 2000)
WHERE concat_ws(' ', "name", "brand") ~ '[々㐀-䶿一-鿿]'
  AND "search_text" !~ '[々㐀-䶿一-鿿]';
