import { expect, it } from 'vitest'
import { buildTerminalShortcutKey } from '../../key-input/terminal-accessory-keys'
import { customKeyDraft } from './custom-key-draft'

const saved = (label: string, bytes: string) => ({ id: 'k', label, bytes, enter: false })

it('reopens a saved combo as the combo it was made from', () => {
  for (const shortcut of [
    { key: 'c', modifiers: ['ctrl' as const] },
    { key: '+', modifiers: ['alt' as const] },
    { key: 'k', modifiers: ['ctrl' as const, 'alt' as const, 'shift' as const] },
    { key: 'pageUp', modifiers: ['shift' as const] },
    { key: 'f5', modifiers: [] }
  ]) {
    const built = buildTerminalShortcutKey(shortcut)!
    expect(customKeyDraft(saved(built.label, built.bytes))).toMatchObject({
      kind: 'combo',
      shortcut
    })
  }
})

it('reopens text with its Enter apart, even when it is named like a combo', () => {
  expect(customKeyDraft(saved('Build', 'pnpm build\r'))).toMatchObject({
    kind: 'text',
    label: 'Build',
    text: 'pnpm build',
    enter: true
  })
  expect(customKeyDraft(saved('Ctrl+C', 'copy'))).toMatchObject({
    kind: 'text',
    text: 'copy',
    enter: false
  })
})
