import { expect, it } from 'vitest'
import type { AiVaultTurnTokens } from '../../../../../src/shared/ai-vault/contracts/ai-vault-turn-tokens'
import { turnBoundaries, turnsToRead, withTurnTokens } from './mobile-turn-token-boundaries'

const turn = (id: string, startedAt: number) => ({ id, startedAt })
const spent = (id: string, output: number): AiVaultTurnTokens => ({
  id,
  main: { calls: 1, tokens: { input: 1, cacheWrite: 0, cacheRead: 0, output }, models: [] }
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
  const timing = (startedAt: number) => ({
    state: 'completed' as const,
    startedAt,
    observedAt: startedAt
  })
  const { turns, unclear } = turnBoundaries(
    new Map([
      ['a', timing(1)],
      ['b', null],
      ['c', timing(3)]
    ])
  )
  expect(ids(turns)).toBe('ac')
  expect([...unclear]).toEqual(['a'])
})
