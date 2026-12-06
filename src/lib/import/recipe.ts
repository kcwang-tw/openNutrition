// Recipe pages: nearly every recipe site embeds a schema.org Recipe as JSON-LD for search engines.
// We read its name, yield and ingredient lines, then split each line into amount, unit and food.

export interface RecipeDraft {
  name: string
  servings: number | null
  ingredients: string[]
  url: string | null
}

function findRecipe(node: unknown): Record<string, unknown> | null {
  if (!node || typeof node !== 'object') return null
  if (Array.isArray(node)) {
    for (const n of node) {
      const r = findRecipe(n)
      if (r) return r
    }
    return null
  }
  const o = node as Record<string, unknown>
  const type = o['@type']
  if (type === 'Recipe' || (Array.isArray(type) && type.includes('Recipe'))) return o
  return findRecipe(o['@graph']) ?? findRecipe(o.mainEntity) ?? null
}

const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#039;/g, "'").replace(/&nbsp;/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()

/** The schema.org Recipe in an HTML page, or null. */
export function recipeFromHtml(html: string, url: string | null = null): RecipeDraft | null {
  const blocks = html.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi) ?? []
  for (const b of blocks) {
    const json = b.replace(/^<script[^>]*>/i, '').replace(/<\/script>$/i, '')
    let data: unknown
    try {
      data = JSON.parse(json)
    } catch {
      continue
    }
    const r = findRecipe(data)
    if (!r) continue
    const ingredients = (Array.isArray(r.recipeIngredient) ? r.recipeIngredient : Array.isArray(r.ingredients) ? r.ingredients : []).filter((x): x is string => typeof x === 'string').map(decode).filter(Boolean).slice(0, 60)
    if (!ingredients.length) continue
    const y = Array.isArray(r.recipeYield) ? r.recipeYield[0] : r.recipeYield
    const servings = typeof y === 'number' ? y : typeof y === 'string' ? Number(/\d+/.exec(y)?.[0]) || null : null
    return { name: decode(String(r.name ?? '')).slice(0, 120) || 'Recipe', servings: servings && servings > 0 && servings <= 100 ? servings : null, ingredients, url }
  }
  return null
}

export interface ParsedLine {
  line: string
  amount: number | null
  /** our unit id (g, ml, cup, tbsp, ...) or null for a count ("3 eggs") */
  unit: string | null
  /** what to search for */
  food: string
}

const FRACTIONS: Record<string, number> = { '½': 0.5, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 0.25, '¾': 0.75, '⅛': 0.125 }
const UNITS: [RegExp, string, number][] = [
  [/^(g|gr|grams?|gramm)$/i, 'g', 1],
  [/^(kg|kilograms?|kilogramm)$/i, 'g', 1000],
  [/^(mg)$/i, 'g', 0.001],
  [/^(ml|milliliters?|millilitres?)$/i, 'ml', 1],
  [/^(cl)$/i, 'ml', 10],
  [/^(dl)$/i, 'ml', 100],
  [/^(l|liters?|litres?|liter)$/i, 'ml', 1000],
  [/^(cups?|tassen?|c)$/i, 'cup', 1],
  [/^(tbsp|tbs|tablespoons?|el|essl(ö|oe)ffel?)\.?$/i, 'tbsp', 1],
  [/^(tsp|teaspoons?|tl|teel(ö|oe)ffel?)\.?$/i, 'tsp', 1],
  [/^(oz|ounces?)$/i, 'oz', 1],
  [/^(lbs?|pounds?)$/i, 'lb', 1],
]
// Vietnamese: units are often two words ("thìa canh") and a count takes a classifier ("2 quả trứng",
// "1 tô phở"). The classifier is not part of the food's name, so it is dropped and the count stays a count.
const VI_UNITS: [RegExp, string][] = [
  [/^(?:thìa|muỗng)\s+(?:canh|to)\s+/i, 'tbsp'],
  [/^(?:thìa|muỗng)\s+(?:cà\s+phê|nhỏ|cafe)\s+/i, 'tsp'],
  [/^(?:cốc|ly)\s+/i, 'cup'],
]
// Only after a count, and not where the word starts a food's own name ("trái cây" fruit, "củ cải" radish,
// "củ sen" lotus root): "2 kg trái cây" keeps "trái cây", "2 quả trứng" becomes "trứng".
const VI_CLASSIFIER = /^(?:quả|trái(?!\s+cây)|cái|con|miếng|lát|củ(?!\s+(?:cải|sen|đậu|kiệu|hành|dền|năng|từ))|hộp|gói|lon|chai|tô|bát|chén|đĩa|suất|phần|cuốn|ổ|viên|bịch|nắm|khúc)\s+/i
const NOISE = /\b(to taste|nach belieben|optional|for serving|zum servieren|finely|fein|chopped|gehackt|diced|gewürfelt|sliced|geschnitten|minced|fresh|frisch|large|gross|small|klein|medium|mittel|about|etwa|ca\.?|of)\b/gi

// Chinese amounts: "200克雞胸肉", "兩顆蛋", "半碗白飯", "1 杯 豆漿". Written without spaces and with
// number words and counting words (顆, 根, 碗 …), so the line is rewritten into the form below first:
// "200 g 雞胸肉", "2 蛋", "0.5 白飯". A counting word means the food's own piece or portion; a number
// word needs one (or a unit) to count as an amount.
const ZH_DIGIT: Record<string, number> = { 零: 0, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }
const ZH_UNIT: [RegExp, string][] = [[/^(公克|克)$/, 'g'], [/^(公斤|千克)$/, 'kg'], [/^(毫升|cc|c\.c\.)$/i, 'ml'], [/^公升$/, 'l'], [/^(大匙|湯匙)$/, 'tbsp'], [/^(小匙|茶匙)$/, 'tsp']]
const ZH_LINE = /^(\d+(?:\.\d+)?|半|[零一二兩三四五六七八九十]+) ?(公克|克|公斤|千克|毫升|c\.c\.|cc|公升|大匙|湯匙|小匙|茶匙)? ?(顆|個|根|片|條|塊|隻|份|碗|盒|罐|瓶|包|粒|杯|盤|串|把)?(半)? ?(?:的 ?)?([\s\S]+)$/i

function zhNumber(w: string): number {
  if (/^\d/.test(w)) return Number(w)
  if (w === '半') return 0.5
  const ten = w.indexOf('十')
  if (ten < 0) return ZH_DIGIT[w] ?? 1
  return (ten === 0 ? 1 : (ZH_DIGIT[w[0]] ?? 1)) * 10 + (ZH_DIGIT[w.slice(ten + 1)] ?? 0)
}

/** "一個半貝果" -> "1.5 貝果"; a line that is not a Chinese amount comes back unchanged. */
function fromChinese(line: string): string {
  // whitespace folded to single spaces and the line capped first, so the pattern cannot backtrack for long
  const m = ZH_LINE.exec(line.replace(/\s+/g, ' ').trim().slice(0, 200))
  if (!m || !/[\u4e00-\u9fff]/.test(m[5])) return line
  // a number word on its own is part of a name: 三明治 (sandwich), 五穀米, 四季豆
  if (!/^\d/.test(m[1]) && !m[2] && !m[3]) return line
  const unit = m[2] ? ZH_UNIT.find(([re]) => re.test(m[2]))?.[1] : undefined
  return [zhNumber(m[1]) + (m[4] ? 0.5 : 0), unit, m[5].trim()].filter((x) => x !== undefined).join(' ')
}

export function parseIngredientLine(line: string): ParsedLine {
  let s = (/[\u4e00-\u9fff]/.test(line) ? fromChinese(line) : line).replace(/\([^)]*\)/g, ' ').replace(/,(\s.*)?$/, '').trim() // "0,5 kg" keeps its decimal comma
  for (const [k, v] of Object.entries(FRACTIONS)) s = s.replace(new RegExp(`(\\d)\\s*${k}`), (_m, d) => String(Number(d) + v)).replace(k, String(v))
  // "a banana", "two eggs", "zwei Eier": number words count too
  const words = /^(a|an|one|ein|eine|einen|two|zwei|three|drei|four|vier|five|fünf|half|halbe?n?|un|une|deux|trois|uno|una|due|tre|dos|tres|três|um|uma|dois|duas|mezzo|mezza|medio|media|meio|meia|demi|demie|một|hai|nửa)\s+/i.exec(s)
  if (words) {
    const n: Record<string, number> = { a: 1, an: 1, one: 1, ein: 1, eine: 1, einen: 1, two: 2, zwei: 2, three: 3, drei: 3, four: 4, vier: 4, five: 5, fünf: 5, half: 0.5, halb: 0.5, halbe: 0.5, halben: 0.5, un: 1, une: 1, deux: 2, trois: 3, uno: 1, una: 1, due: 2, tre: 3, dos: 2, tres: 3, três: 3, um: 1, uma: 1, dois: 2, duas: 2, mezzo: 0.5, mezza: 0.5, medio: 0.5, media: 0.5, meio: 0.5, meia: 0.5, demi: 0.5, demie: 0.5, một: 1, hai: 2, nửa: 0.5 }
    s = `${n[words[1].toLowerCase()] ?? 1} ${s.slice(words[0].length)}`
  }
  let amount: number | null = null
  const m = /^(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|to|bis)\s*\d+(?:[.,]\d+)?)?(?:\s+(\d+)\/(\d+))?|^(\d+)\/(\d+)/.exec(s)
  if (m) {
    if (m[5]) amount = Number(m[5]) / Number(m[6])
    else {
      amount = Number(m[1].replace(',', '.'))
      if (m[2]) amount += Number(m[2]) / Number(m[3])
    }
    s = s.slice(m[0].length).trim()
  }
  let unit: string | null = null
  const vi = amount !== null ? VI_UNITS.find(([re]) => re.test(s)) : undefined
  if (vi) {
    unit = vi[1]
    s = s.replace(vi[0], '')
  }
  if (amount !== null) s = s.replace(VI_CLASSIFIER, '')
  const glued = /^(\d+)?([a-zA-ZäöüÄÖÜ]+)\.?\s+(.*)$/.exec(s)
  const word = glued ? glued[2] : ''
  const hit = unit ? undefined : UNITS.find(([re]) => re.test(word))
  if (hit && amount !== null) {
    unit = hit[1]
    amount *= hit[2]
    s = glued![3]
  }
  const food = s.replace(NOISE, ' ').replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim()
  return { line, amount: amount === null ? null : Math.round(amount * 100) / 100, unit, food }
}
