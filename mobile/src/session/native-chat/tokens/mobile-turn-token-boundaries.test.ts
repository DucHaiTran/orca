import type { NativeChatMessage } from '../../../../../src/shared/native-chat/native-chat-types'
import type { AgentJournalRenderItem } from '../../../../../src/shared/agent-session/journal/agent-session-journal-types'
import { turnContextWindows, turnTokenKeys } from './turn-token-keys'
import { expect, it } from 'vitest'
import type { AiVaultTurnTokens } from '../../../../../src/shared/ai-vault/contracts/ai-vault-turn-tokens'
import { turnBoundaries, turnsToRead, withTurnTokens } from './mobile-turn-token-boundaries'

const turn = (id: string, startedAt: number) => ({ id, startedAt })
const spent = (id: string, output: number): AiVaultTurnTokens => ({
  id,
  main: { calls: 1, tokens: { input: 1, cacheWrite: 0, cacheRead: 0, output }, models: [] }
})
const timing = (startedAt: number) => ({
  state: 'completed' as const,
  startedAt,
  observedAt: startedAt
})
const chat = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, index) => turn(id, index + 1))
const ids = (turns: readonly { id: string }[]) => turns.map(({ id }) => id).join('')

it('asks for a run up to the newest turn, so no turn is billed for a later one it left out', () => {
  const known = withTurnTokens({ figures: new Map() }, chat, chat, [spent('a', 1), spent('d', 4)])
  expect(ids(turnsToRead(chat, known))).toBe('def')
  // An older page loads above: its turns end where the known ones start.
  expect(ids(turnsToRead([turn('z', 0.5), ...chat], known))).toBe('zabcdef')
})

it('reads again a turn last seen running, however many turns have passed since', () => {
  const partial = withTurnTokens({ figures: new Map() }, chat.slice(0, 2), chat.slice(0, 2), [
    spent('b', 2)
  ])
  const later = { ...partial, figures: new Map([...partial.figures, ['c', null]] as const) }
  expect(ids(turnsToRead(chat, later))).toBe('abcdef')
  const reread = withTurnTokens(partial, chat, chat, [spent('b', 20)])
  expect(reread.figures.get('b')?.main.tokens.output).toBe(20)
})

it('gives no figures to a turn whose end is unknown', () => {
  const rows = ['old', 'a', 'b', 'c', 'orca:sent'].map((id, index) => ({
    id,
    role: 'user' as const,
    timestamp: index
  }))
  const { turns, unclear } = turnBoundaries(
    new Map([
      ['a', timing(1)],
      ['b', null],
      ['c', timing(3)],
      ['drew nothing', timing(4)]
    ]),
    rows,
    rows.map(({ id }) => id)
  )
  // A question from before any record counts by its own time; a send still on its way does not.
  expect(turns).toEqual([turn('old', 0), turn('a', 1), turn('c', 3), turn('drew nothing', 4)])
  expect([...unclear]).toEqual(['a'])
})

it('gives rows from before any record to the question above them', () => {
  const row = (id: string, role: 'user' | 'assistant'): NativeChatMessage => ({
    id,
    role,
    blocks: [],
    timestamp: 0,
    source: 'transcript'
  })
  const rows = [
    row('cut off', 'assistant'),
    row('old', 'user'),
    row('old answer', 'assistant'),
    row('new', 'user'),
    row('new answer', 'assistant'),
    row('no turn', 'assistant')
  ]
  const own = [undefined, 'old', undefined, 'new', 'new', undefined]
  expect(turnTokenKeys(rows, own, new Map([['new', timing(5)]]), null)).toEqual([
    undefined,
    'old',
    'old',
    'new',
    'new',
    undefined
  ])
})

it('takes a turn’s context window from its own report, never from a model picked after it', () => {
  const settled = (itemId: string, contextUsage?: object) =>
    ({
      itemId,
      revision: 1,
      sequence: 1,
      observedAt: 1,
      body: { kind: 'turn', turnId: itemId, state: 'completed', contextUsage }
    }) as unknown as AgentJournalRenderItem
  const report = { kind: 'report', usedTokens: 176_000, windowTokens: 400_000, categories: [] }
  const window = { tokens: 1_000_000, capturedAt: 2 }
  expect([
    ...turnContextWindows([
      settled('reported', { used: report, window }),
      settled('switched', { used: { kind: 'unknown', capturedAt: 2 }, window }),
      settled('stopped', { window }),
      settled('silent')
    ])
  ]).toEqual([
    ['reported', 400_000],
    ['stopped', 1_000_000]
  ])
})
