import type { TerminalLiveAccessoryInput } from '../live-input/terminal-live-accessory-input'
import { buildTerminalShortcutKey, type TerminalShortcutModifier } from './terminal-accessory-keys'
import { createTerminalKeyChordInput } from './terminal-key-chord-input'
import { hasStickyModifier, type StickyModifiers } from './terminal-sticky-modifiers'
import { terminalToolbarItem } from './terminal-toolbar-items'

/** Pad keys that open or do something; the toolbar's actions, minus its D-pad, plus attachments and the number pad. */
export const TERMINAL_KEY_PAD_ACTION_IDS = [
  'history',
  'paste',
  'shortcuts',
  'photo',
  'file',
  'numpad'
] as const
export type TerminalKeyPadActionId = (typeof TERMINAL_KEY_PAD_ACTION_IDS)[number]

const MODIFIER_IDS: readonly TerminalShortcutModifier[] = ['ctrl', 'alt', 'shift']
const CHORD_PREFIX = 'chord:'

/** A key that types: a base key with the modifiers it always carries. */
export type TerminalKeyPadSendKey = {
  kind: 'send'
  id: string
  /** Short enough for a seventh of a phone's width. */
  label: string
  /** The full name, for screen readers. */
  name: string
  key: string
  modifiers: readonly TerminalShortcutModifier[]
}

export type TerminalKeyPadKey =
  | TerminalKeyPadSendKey
  | { kind: 'action'; id: TerminalKeyPadActionId }
  | { kind: 'modifier'; id: TerminalShortcutModifier }
  | { kind: 'custom'; id: string; customId: string }

/** Id of a key the toolbar has no id for: `chord:ctrl:k`, `chord::home`, `chord::|`. */
function chordId(key: string, ...modifiers: TerminalShortcutModifier[]): string {
  return `${CHORD_PREFIX}${modifiers.join('-')}:${key}`
}

// Named for what they do; every other key is named by its combo.
const SHORT_NAMES: Record<string, string> = {
  [chordId('w', 'ctrl')]: '⌫Word',
  [chordId('d', 'alt')]: 'Word⌦'
}

function shortLabel(label: string): string {
  return label.replace('Ctrl+', '^').replace('Alt+', 'A-').replace('Shift+', '⇧')
}

function sendKey(
  id: string,
  key: string,
  modifiers: readonly TerminalShortcutModifier[]
): TerminalKeyPadSendKey | null {
  const built = buildTerminalShortcutKey({ key, modifiers: [...modifiers] })
  return built
    ? {
        kind: 'send',
        id,
        label: SHORT_NAMES[id] ?? shortLabel(built.label),
        name: built.accessibilityLabel,
        key,
        modifiers
      }
    : null
}

function parseChord(id: string): TerminalKeyPadSendKey | null {
  const rest = id.slice(CHORD_PREFIX.length)
  const split = rest.indexOf(':')
  if (split === -1) {
    return null
  }
  const names = split === 0 ? [] : rest.slice(0, split).split('-')
  const modifiers = MODIFIER_IDS.filter((modifier) => names.includes(modifier))
  return modifiers.length === names.length ? sendKey(id, rest.slice(split + 1), modifiers) : null
}

/** The toolbar's own built-in ids as a base key and modifiers, so a held Ctrl or Alt adds to them. */
function builtInKey(id: string): TerminalKeyPadSendKey | null {
  const ctrl = /^ctrl([A-Z])$/.exec(id)
  if (ctrl) {
    return sendKey(id, ctrl[1]!.toLowerCase(), ['ctrl'])
  }
  return id === 'shiftTab' ? sendKey(id, 'tab', ['shift']) : sendKey(id, id, [])
}

/** The key an id names, or null for an id this version doesn't know. */
export function terminalKeyPadKey(id: string): TerminalKeyPadKey | null {
  const action = TERMINAL_KEY_PAD_ACTION_IDS.find((known) => known === id)
  if (action) {
    return { kind: 'action', id: action }
  }
  const modifier = MODIFIER_IDS.find((known) => known === id)
  if (modifier) {
    return { kind: 'modifier', id: modifier }
  }
  if (id.startsWith(CHORD_PREFIX)) {
    return parseChord(id)
  }
  const item = terminalToolbarItem(id)
  if (item?.kind === 'custom') {
    return item
  }
  return item?.kind === 'key' ? builtInKey(id) : null
}

/**
 * What a key sends with the held modifiers added to its own. `usesHeld` is false when no combo
 * encodes them (Ctrl+1): the key then goes out as itself and they wait for the next key.
 */
export function terminalKeyPadInput(
  { key, modifiers }: Pick<TerminalKeyPadSendKey, 'key' | 'modifiers'>,
  held: StickyModifiers
): { input: TerminalLiveAccessoryInput; usesHeld: boolean } | null {
  const chord = (withHeld: boolean) =>
    createTerminalKeyChordInput({
      key,
      ctrl: modifiers.includes('ctrl') || (withHeld && held.ctrl !== 'off'),
      alt: modifiers.includes('alt') || (withHeld && held.alt !== 'off'),
      shift: modifiers.includes('shift') || (withHeld && held.shift !== 'off')
    })
  const withHeld = hasStickyModifier(held) ? chord(true) : null
  if (withHeld) {
    return { input: withHeld, usesHeld: true }
  }
  const plain = chord(false)
  return plain ? { input: plain, usesHeld: false } : null
}

export type FixedTerminalKeyPadKey = {
  id: string
  /** The cap's words, where they differ from the key's own label. */
  label?: string
  /** Sends again and again while held. */
  repeat?: boolean
  /** Sent, or for an action run, instead when the key is held. */
  holdId?: string
}

/** The page whose keys never move, as on 9remote: arrows in an inverted T beside the modifiers. */
export const FIXED_TERMINAL_KEY_PAD_KEYS: readonly FixedTerminalKeyPadKey[] = [
  // The number pad is a hold away; DEL has the slot it had.
  { id: 'escape', label: 'ESC', holdId: 'numpad' },
  { id: 'ctrlC', holdId: 'ctrlD' },
  { id: chordId('w', 'ctrl'), label: '⌫WORD', repeat: true },
  { id: chordId('/'), holdId: chordId('\\') },
  { id: 'arrowUp', repeat: true },
  { id: 'delete', label: 'DEL', repeat: true },
  { id: chordId('pageUp'), label: 'PGUP', repeat: true },
  { id: 'tab', label: 'TAB', holdId: 'shiftTab' },
  { id: 'ctrl', label: 'CTRL' },
  { id: 'alt', label: 'ALT' },
  { id: 'arrowLeft', repeat: true },
  { id: 'arrowDown', repeat: true },
  { id: 'arrowRight', repeat: true },
  { id: chordId('pageDown'), label: 'PGDN', repeat: true }
]

export type TerminalKeyPadGroupId =
  | 'actions'
  | 'modifiers'
  | 'editing'
  | 'arrows'
  | 'ctrl'
  | 'alt'
  | 'function'
  | 'symbols'

// Ctrl combos the toolbar already names keep its ids.
const TOOLBAR_CTRL = 'cdzlraewu'
const OTHER_CTRL = 'kbfpntxygosq\\]'

/** Every built-in key the user can put on a page. */
export const TERMINAL_KEY_PAD_GROUPS: readonly {
  id: TerminalKeyPadGroupId
  keyIds: readonly string[]
}[] = [
  { id: 'actions', keyIds: TERMINAL_KEY_PAD_ACTION_IDS },
  { id: 'modifiers', keyIds: MODIFIER_IDS },
  {
    id: 'editing',
    keyIds: [
      'escape',
      'tab',
      'shiftTab',
      'enter',
      'backspace',
      chordId('w', 'ctrl'),
      chordId('d', 'alt'),
      'space',
      'delete',
      chordId('insert')
    ]
  },
  {
    id: 'arrows',
    keyIds: [
      'arrowUp',
      'arrowDown',
      'arrowLeft',
      'arrowRight',
      chordId('arrowLeft', 'ctrl'),
      chordId('arrowRight', 'ctrl'),
      chordId('arrowUp', 'shift'),
      chordId('arrowDown', 'shift'),
      ...['home', 'end', 'pageUp', 'pageDown'].map((key) => chordId(key))
    ]
  },
  {
    id: 'ctrl',
    keyIds: [
      ...Array.from(TOOLBAR_CTRL, (letter) => `ctrl${letter.toUpperCase()}`),
      ...Array.from(OTHER_CTRL, (key) => chordId(key, 'ctrl'))
    ]
  },
  { id: 'alt', keyIds: ['b', 'f', '.', 'backspace'].map((key) => chordId(key, 'alt')) },
  { id: 'function', keyIds: Array.from({ length: 12 }, (_, index) => chordId(`f${index + 1}`)) },
  {
    id: 'symbols',
    keyIds: Array.from('|~/\\-_&*$`\'":;=+<>()[]{}#!@%^?', (symbol) => chordId(symbol))
  }
]
