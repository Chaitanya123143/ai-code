import { describe, expect, it } from 'vitest'
import { formatDate, languageToExtension, languageToMonaco } from '../lib/utils'

describe('language utilities', () => {
  it('maps languages to Monaco ids', () => {
    expect(languageToMonaco('python')).toBe('python')
    expect(languageToMonaco('javascript')).toBe('javascript')
  })

  it('maps languages to file extensions', () => {
    expect(languageToExtension('python')).toBe('py')
    expect(languageToExtension('javascript')).toBe('js')
  })

  it('formats dates', () => {
    const formatted = formatDate('2026-08-01T12:00:00Z')
    expect(formatted).toContain('2026')
  })
})
