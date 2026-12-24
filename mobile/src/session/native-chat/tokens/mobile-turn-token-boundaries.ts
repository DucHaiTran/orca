import type { StructuredAgentTurnTiming } from '../../../../../src/shared/agent-session/view/structured-agent-session-turn-timing'
import {
  AI_VAULT_TURN_TOKENS_MAX_TURNS,
  type AiVaultTurnTokens
} from '../../../../../src/shared/ai-vault/contracts/ai-vault-turn-tokens'

export type TurnBoundary = { id: string; startedAt: number }

/** A chat's timed turns, oldest first, and those whose end is unknown because the next has no start. */
export function turnBoundaries(timings: ReadonlyMap<string, StructuredAgentTurnTiming | null>): {
  turns: readonly TurnBoundary[]
  unclear: ReadonlySet<string>
} {
  const turns: TurnBoundary[] = []
  const unclear = new Set<string>()
  for (const [id, timing] of timings) {
    if (timing) {
      turns.push({ id, startedAt: timing.startedAt })
    } else if (turns.length > 0) {
      unclear.add(turns.at(-1)!.id)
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
