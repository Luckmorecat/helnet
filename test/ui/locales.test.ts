import { describe, expect, it } from 'vitest'
import { ERROR_CODES } from '../../src/shared/errors'
import en from '../../src/ui/locales/en.json'
import uk from '../../src/ui/locales/uk.json'

type Tree = { [key: string]: string | Tree }

function flatten(tree: Tree, prefix = ''): Map<string, string> {
  return new Map(
    Object.entries(tree).flatMap(([key, value]) =>
      typeof value === 'string' ? [[`${prefix}${key}`, value] as const] : [...flatten(value, `${prefix}${key}.`)],
    ),
  )
}

const placeholders = (text: string) => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]).sort()

describe('AC-24: locales', () => {
  const ukTexts = flatten(uk)
  const enTexts = flatten(en)

  it('have the same keys', () => expect([...enTexts.keys()].sort()).toEqual([...ukTexts.keys()].sort()))

  it('have a text and the same placeholders for every key', () => {
    for (const [key, text] of ukTexts) {
      expect(text.trim(), key).not.toBe('')
      expect(enTexts.get(key)?.trim(), key).toBeTruthy()
      expect(placeholders(enTexts.get(key)!), key).toEqual(placeholders(text))
    }
  })

  it('translate exactly the error codes that exist', () =>
    expect(Object.keys(uk.errors).sort()).toEqual([...ERROR_CODES].sort()))
})
