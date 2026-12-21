import { describe, expect, it } from 'vitest'
import { TERMINAL_ACCESSORY_KEY_DEFINITIONS } from './terminal-key-definitions'
import {
  FIXED_TERMINAL_KEY_PAD_KEYS,
  TERMINAL_KEY_PAD_GROUPS,
  terminalKeyPadInput,
  terminalKeyPadKey
} from './terminal-key-pad-keys'
import { NO_STICKY_MODIFIERS, type StickyModifiers } from './terminal-sticky-modifiers'

function send(id: string, held: Partial<StickyModifiers> = {}) {
  const key = terminalKeyPadKey(id)
  if (key?.kind !== 'send') {
    throw new Error(`${id} types nothing`)
  }
  return terminalKeyPadInput(key, { ...NO_STICKY_MODIFIERS, ...held })
}
const bytes = (id: string, held?: Partial<StickyModifiers>) => send(id, held)?.input.bytes

describe('the fixed page', () => {
  it('sends 9remote’s keys, tapped and held', () => {
    expect(
      FIXED_TERMINAL_KEY_PAD_KEYS.map(({ id, holdId }) =>
        terminalKeyPadKey(id)?.kind === 'modifier'
          ? id
          : terminalKeyPadKey(id)?.kind === 'action'
            ? [id, bytes(holdId!)]
            : holdId
              ? [bytes(id), terminalKeyPadKey(holdId)?.kind === 'action' ? holdId : bytes(holdId)]
              : bytes(id)
      )
    ).toEqual([
      ['\x1b', 'numpad'],
      ['\x03', '\x04'],
      '\x17',
      ['/', '\\'],
      '\x1b[A',
      '\x1b[3~',
      '\x1b[5~',
      ['\t', '\x1b[Z'],
      'ctrl',
      'alt',
      '\x1b[D',
      '\x1b[B',
      '\x1b[C',
      '\x1b[6~'
    ])
  })
})

describe('what a key sends', () => {
  it('matches the toolbar for every key the two share', () => {
    for (const { id, bytes: expected } of TERMINAL_ACCESSORY_KEY_DEFINITIONS) {
      expect(bytes(id), id).toBe(expected)
    }
  })

  it('adds a held modifier to the ones the key carries, and uses it up', () => {
    expect(send('arrowLeft', { ctrl: 'once' })).toEqual({
      input: { bytes: '\x1b[1;5D' },
      usesHeld: true
    })
    expect(bytes('ctrlC', { alt: 'locked' })).toBe('\x1b\x03')
    expect(bytes('chord:ctrl:arrowRight', { shift: 'once' })).toBe('\x1b[1;6C')
    expect(bytes('chord::/', { ctrl: 'once' })).toBe('\x1f')
  })

  it('sends the key itself and keeps the modifier when no combo encodes the two', () => {
    expect(send('chord::=', { ctrl: 'once' })).toEqual({ input: { bytes: '=' }, usesHeld: false })
  })

  it('tells the live field which keys edit it, so a half-typed word stays in step', () => {
    expect(send('backspace')?.input).toEqual({ bytes: '\x7f', localEdit: 'backspace' })
    expect(send('delete')?.input).toEqual({ bytes: '\x1b[3~', localEdit: 'delete' })
  })

  it('reads symbols that the id format itself uses', () => {
    expect(bytes('chord:::')).toBe(':')
    expect(bytes('chord::-')).toBe('-')
    expect(bytes('chord:ctrl-alt:k')).toBe('\x1b\x0b')
  })
})

it('offers only keys it can send, each once', () => {
  const ids = TERMINAL_KEY_PAD_GROUPS.flatMap((group) => group.keyIds)
  expect(ids.filter((id) => terminalKeyPadKey(id) === null)).toEqual([])
  expect(new Set(ids).size).toBe(ids.length)
})

it('knows nothing of ids from elsewhere', () => {
  for (const id of ['', 'dpad', 'nope', 'chord:', 'chord:ctrl', 'chord:hyper:k', 'chord::nope']) {
    expect(terminalKeyPadKey(id), id).toBeNull()
  }
})
