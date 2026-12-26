import { describe, expect, it } from 'vitest'
import { getThemeList, getThemeMeta, getThemeAccent, getThemeOptionColor } from '../src/themeList.js'
import { getThemeList as legacyGetThemeList } from '../src/utils.js'

describe('themeList', () => {
  it('keeps the compatible theme list and resolves metadata', () => {
    const list = getThemeList()
    expect(legacyGetThemeList()).toEqual(list)
    expect(list[0].value).toBe('')
    expect(getThemeMeta(list, 'missing').dark).toBe(false)
    expect(getThemeAccent('#ffffff')).toBe('#00c0b8')
    expect(getThemeAccent('#123456')).toBe('#123456')
    expect(getThemeAccent('', '#abcdef')).toBe('#abcdef')
    expect(getThemeAccent('')).toBe('#00c0b8')
  })

  it('chooses readable option colors for theme backgrounds', () => {
    for (const item of getThemeList()) {
      expect(['#ffffff', '#1f2937']).toContain(getThemeOptionColor(item))
      expect(getThemeOptionColor(item)).toBe(item.dark ? '#ffffff' : '#1f2937')
    }
    expect(getThemeOptionColor({ theme: { backgroundColor: '#000' } })).toBe('#ffffff')
    expect(getThemeOptionColor({ theme: { backgroundColor: 'rgb(255, 255, 255)' } })).toBe('#1f2937')
    expect(getThemeOptionColor({ theme: { backgroundColor: 'black' } })).toBe('#ffffff')
    expect(getThemeOptionColor({ theme: { backgroundColor: 'white' } })).toBe('#1f2937')
    expect(getThemeOptionColor({ dark: true })).toBe('#ffffff')
    expect(getThemeOptionColor({ dark: true, theme: { backgroundColor: 'unknown' } })).toBe('#ffffff')
    expect(getThemeOptionColor({ theme: { backgroundColor: 'unknown' } })).toBe('#1f2937')
    expect(getThemeOptionColor(undefined)).toBe('#1f2937')
  })
})
