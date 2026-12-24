import type { NativeChatMessage } from '../../../../../src/shared/native-chat/native-chat-types'
import type { StructuredAgentTurnTiming } from '../../../../../src/shared/agent-session/view/structured-agent-session-turn-timing'
import {
  AI_VAULT_TURN_TOKENS_MAX_TURNS,
  type AiVaultTurnTokens
} from '../../../../../src/shared/ai-vault/contracts/ai-vault-turn-tokens'
import { opensUnrecordedTurn } from './turn-token-keys'

export type TurnBoundary = { id: string; startedAt: number }

/** A chat's turns by when each began, and those whose end is unknown because the next has no start.
 *  Turns from before the chat was Orca's have no record, so theirs is when their question was sent. */
export function turnBoundaries(
  timings: ReadonlyMap<string, StructuredAgentTurnTiming | null>,
  rows: readonly Pick<NativeChatMessage, 'id' | 'role' | 'timestamp' | 'queued' | 'unsent'>[],
  turnKeys: readonly (string | undefined)[]
): { turns: readonly TurnBoundary[]; unclear: ReadonlySet<string> } {
  const startedAt = new Map<string, number | null>()
  rows.forEach((row, index) => {
    const id = turnKeys[index]
    if (id === undefined || startedAt.has(id)) {
      return
    }
    const timing = timings.get(id)
    if (timing !== undefined) {
      startedAt.set(id, timing?.startedAt ?? null)
    } else if (opensUnrecordedTurn(row, id, timings)) {
      startedAt.set(id, row.timestamp)
    }
  })
  const turns: TurnBoundary[] = []
  const unclear = new Set<string>()
  let before: string | undefined
  for (const [id, at] of startedAt) {
    if (at !== null) {
      turns.push({ id, startedAt: at })
      before = id
    } else if (before !== undefined) {
      unclear.add(before)
    }
  }
  // A turn that drew no row still ends the one before it.
  before = undefined
  for (const [id, timing] of timings) {
    if (!timing) {
      if (before !== undefined) {
        unclear.add(before)
      }
      continue
    }
    before = id
    if (!startedAt.has(id)) {
      turns.push({ id, startedAt: timing.startedAt })
    }
  }
  turns.sort((a, b) => a.startedAt - b.startedAt)
  return { turns, unclear }
}

/** Turns this close to the end can still gain figures: late rows, and subagents still at work. */
const OPEN_TURNS = 3

/** What a chat's reads have found; `openFrom` is the oldest turn that could still gain figures at the last one. */
export type KnownTurnTokens = {
  figures: ReadonlyMap<string, AiVaultTurnTokens | null>
  openFrom?: string
}

/** The turns to ask for: always a run up to the newest, since the host reads each turn's end from the next one's start. */
export function turnsToRead(
  turns: readonly TurnBoundary[],
  { figures, openFrom }: KnownTurnTokens
): readonly TurnBoundary[] {
  const from = turns.findIndex(
    (turn, index) =>
      !figures.has(turn.id) || turn.id === openFrom || index >= turns.length - OPEN_TURNS
  )
  return turns.slice(Math.max(from, turns.length - AI_VAULT_TURN_TOKENS_MAX_TURNS, 0))
}

/** The known figures with one answer added; an unchanged turn keeps its object, so its row stays put. */
export function withTurnTokens(
  known: KnownTurnTokens,
  turns: readonly TurnBoundary[],
  asked: readonly TurnBoundary[],
  answered: readonly AiVaultTurnTokens[]
): KnownTurnTokens {
  const found = new Map(answered.map((turn) => [turn.id, turn]))
  // Turns past the cap are never asked for, and count as unreported.
  const figures = new Map(turns.map(({ id }) => [id, known.figures.get(id) ?? null]))
  for (const { id } of asked) {
    const next = found.get(id) ?? null
    if (JSON.stringify(figures.get(id)) !== JSON.stringify(next)) {
      figures.set(id, next)
    }
  }
  return {
    figures: new Map([...known.figures, ...figures]),
    openFrom: turns.at(-OPEN_TURNS)?.id ?? turns[0]?.id
  }
}
