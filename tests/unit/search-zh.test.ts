import { describe, expect, it } from 'vitest'
import { englishFor } from '@/modules/foods/terms'
import { splitChinese } from '@/modules/foods/terms-zh'
import { searchKey } from '@/modules/foods/text'

describe('Chinese food search', () => {
  it('keeps Chinese characters in the search key', () => {
    expect(searchKey('雞胸肉（生）', 'Brand')).toBe('雞胸肉 生 brand')
    expect(searchKey('Häagen-Dazs 香草冰淇淋')).toBe('haagen dazs 香草冰淇淋')
  })
  it('splits a query written without spaces into known words', () => {
    expect(splitChinese('燕麥牛奶')).toEqual(['燕麥', '牛奶'])
    expect(splitChinese('雞胸肉')).toEqual(['雞胸肉'])
    expect(splitChinese('黑糖珍珠鮮奶')).toEqual(['黑糖珍珠', '鮮奶'])
    expect(splitChinese('oats')).toEqual(['oats'])
  })
  it('finds the English catalogue words for Chinese food words', () => {
    expect(englishFor('雞胸肉')).toEqual(['chicken breast'])
    expect(englishFor('燕麥')).toContain('oats')
    expect(englishFor('haferflocken')).toEqual(['oats'])
    expect(englishFor('不存在')).toEqual([])
  })
})
