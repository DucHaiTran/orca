import {
  buildTerminalShortcutKey,
  normalizeShortcutKeyInput,
  type TerminalShortcutBinding,
  type TerminalShortcutModifier
} from '../../key-input/terminal-accessory-keys'
import type { CustomKey } from '../../key-input/terminal-custom-keys'
import { TERMINAL_SHORTCUT_SPECIAL_KEY_DEFINITIONS } from '../../key-input/terminal-key-definitions'

export type CustomKeyDraft = {
  kind: 'combo' | 'text'
  shortcut: TerminalShortcutBinding
  label: string
  text: string
  enter: boolean
}

const NEW_KEY: CustomKeyDraft = {
  kind: 'combo',
  shortcut: { key: 'c', modifiers: ['ctrl'] },
  label: '',
  text: '',
  enter: true
}

const MODIFIERS: Record<string, TerminalShortcutModifier> = {
  Ctrl: 'ctrl',
  Alt: 'alt',
  Shift: 'shift'
}

/** The combo a key was built from, read back from its label and held to the bytes it stored. */
function savedShortcut({ label, bytes }: CustomKey): TerminalShortcutBinding | null {
  const modifiers: TerminalShortcutModifier[] = []
  let rest = label
  for (;;) {
    const name = /^(Ctrl|Alt|Shift)\+(?=.)/.exec(rest)?.[1]
    if (!name) {
      break
    }
    modifiers.push(MODIFIERS[name]!)
    rest = rest.slice(name.length + 1)
  }
  const special = TERMINAL_SHORTCUT_SPECIAL_KEY_DEFINITIONS.find((key) => key.label === rest)
  const key = special?.id ?? normalizeShortcutKeyInput(rest)
  if (!key) {
    return null
  }
  const shortcut = { key, modifiers }
  const built = buildTerminalShortcutKey(shortcut)
  return built?.label === label && built.bytes === bytes ? shortcut : null
}

/** What the key sheet opens with: a new key's defaults, or the saved key as it was made. */
export function customKeyDraft(key: CustomKey | null): CustomKeyDraft {
  if (!key) {
    return NEW_KEY
  }
  const shortcut = savedShortcut(key)
  if (shortcut) {
    return { ...NEW_KEY, shortcut }
  }
  const enter = key.bytes.endsWith('\r')
  return {
    ...NEW_KEY,
    kind: 'text',
    label: key.label,
    text: enter ? key.bytes.slice(0, -1) : key.bytes,
    enter
  }
}
