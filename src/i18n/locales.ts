// The languages openNutrition speaks, and how each one formats numbers and dates. No React or
// dictionaries in here, so server code and zod schemas can import it cheaply.
export const LOCALE_IDS = ['en', 'de', 'fr', 'it', 'es', 'pt', 'vi', 'zh-Hant'] as const
export type Locale = (typeof LOCALE_IDS)[number]

export const LOCALE_NAMES: Record<Locale, string> = { en: 'English', de: 'Deutsch', fr: 'Français', it: 'Italiano', es: 'Español', pt: 'Português', vi: 'Tiếng Việt', 'zh-Hant': '繁體中文' }

// Swiss formats for the Swiss languages (1'234.5, 17.10.2026), the usual ones elsewhere
const INTL: Record<Locale, string> = { en: 'en-GB', de: 'de-CH', fr: 'fr-CH', it: 'it-CH', es: 'es-ES', pt: 'pt-PT', vi: 'vi-VN', 'zh-Hant': 'zh-Hant' }
const SPEECH: Record<Locale, string> = { en: 'en-US', de: 'de-CH', fr: 'fr-CH', it: 'it-CH', es: 'es-ES', pt: 'pt-PT', vi: 'vi-VN', 'zh-Hant': 'zh-Hant' }

export const isLocale = (v: unknown): v is Locale => typeof v === 'string' && (LOCALE_IDS as readonly string[]).includes(v)
export const intlLocale = (l: string) => INTL[isLocale(l) ? l : 'en']
export const speechLocale = (l: string) => SPEECH[isLocale(l) ? l : 'en']

/**
 * The app language for one BCP 47 tag, or null. Chinese is told by script: Traditional (zh-Hant,
 * zh-HK, zh-MO, zh-Hant) is spoken; Simplified (zh-CN, zh-SG, zh-Hans, plain zh) is not, so it
 * falls through to the next language the person listed.
 */
export function localeFor(tag: string): Locale | null {
  const t = tag.trim().toLowerCase()
  if (t.startsWith('zh')) return /^zh-(tw|hk|mo|hant)\b/.test(t) ? 'zh-Hant' : null
  const base = t.slice(0, 2)
  return isLocale(base) ? base : null
}

/** The first of the browser's (or Accept-Language's) languages we speak, else English. */
export function pickLocale(langs: readonly string[] | string | null | undefined): Locale {
  const list = typeof langs === 'string' ? langs.split(',').map((x) => x.split(';')[0]) : (langs ?? [])
  for (const l of list) {
    const hit = localeFor(l)
    if (hit) return hit
  }
  return 'en'
}

export const browserLocale = (): Locale => (typeof navigator === 'undefined' ? 'en' : pickLocale(navigator.languages?.length ? navigator.languages : [navigator.language]))
