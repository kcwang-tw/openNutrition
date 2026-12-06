// 列出 en.ts 有、zh-TW.ts 還沒翻的 key（附英文原文），以及上游已刪掉、zh-TW.ts 還留著的 key。
// 印出的行可以直接翻好貼進 src/i18n/zh-TW.ts。全部對齊時什麼都不印。
//
//   npx tsx scripts/fork/missing-keys.ts
import en from '../../src/i18n/en'
import zhTW from '../../src/i18n/zh-TW'

const have = new Set(Object.keys(zhTW))
const want = Object.keys(en)
const missing = want.filter((k) => !have.has(k))
const extra = [...have].filter((k) => !(k in en))

if (missing.length) {
  console.log(`zh-TW 缺 ${missing.length} 個 key（英文原文）：`)
  for (const k of missing) console.log(`  '${k}': ${JSON.stringify(en[k as keyof typeof en])},`)
}
if (extra.length) console.log(`zh-TW 多出 ${extra.length} 個上游已刪除的 key：${extra.join(', ')}`)
