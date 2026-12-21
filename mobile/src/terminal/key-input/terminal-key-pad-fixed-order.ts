import { FIXED_TERMINAL_KEY_PAD_KEYS } from './terminal-key-pad-keys'

const FIXED_IDS = FIXED_TERMINAL_KEY_PAD_KEYS.map((key) => key.id)

/** Every fixed key once, in the saved order; ones the saved order lacks keep their place at the end. */
export function fixedKeyOrder(saved: readonly unknown[]): string[] {
  const known = [...new Set(saved)].filter(
    (id): id is string => typeof id === 'string' && FIXED_IDS.includes(id)
  )
  return [...known, ...FIXED_IDS.filter((id) => !known.includes(id))]
}

/** The fixed page's keys in the user's order. */
export function fixedKeyPadPageKeyIds(page: { keyIds?: readonly string[] }): string[] {
  return page.keyIds ? fixedKeyOrder(page.keyIds) : [...FIXED_IDS]
}
