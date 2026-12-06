// Lists the keys en.ts has that zh-TW.ts has not translated yet (with the English text), and the keys upstream
// removed that zh-TW.ts still has. The printed lines can be translated and pasted into src/i18n/zh-TW.ts.
// Prints nothing when everything lines up.
//
//   npx tsx scripts/fork/missing-keys.ts
import en from '../../src/i18n/en'
import zhTW from '../../src/i18n/zh-TW'

const have = new Set(Object.keys(zhTW))
const want = Object.keys(en)
const missing = want.filter((k) => !have.has(k))
const extra = [...have].filter((k) => !(k in en))

if (missing.length) {
  console.log(`zh-TW is missing ${missing.length} keys (English text):`)
  for (const k of missing) console.log(`  '${k}': ${JSON.stringify(en[k as keyof typeof en])},`)
}
if (extra.length) console.log(`zh-TW has ${extra.length} keys upstream removed: ${extra.join(', ')}`)
