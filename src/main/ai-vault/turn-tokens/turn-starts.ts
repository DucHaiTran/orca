import type { TokenLedger } from './token-ledger'

export type AskedTurn = { id: string; startedAt: number }

// How far the host's clock for a turn can trail the row of its first request.
const FIRST_REQUEST_LEAD_MS = 2_000

/** The turns in order, each from when its prompt was written: the host times a turn from the agent's
 *  first sign of work, which can come just after the row of the request that made it. */
export function turnsFromTheirPrompts(
  asked: readonly AskedTurn[],
  mains: readonly TokenLedger[]
): AskedTurn[] {
  const prompts = mains.flatMap((main) => main.prompts).toSorted((a, b) => a - b)
  const calls = mains.flatMap((main) => main.calls.map((call) => call.at)).toSorted((a, b) => a - b)
  let previous = Number.NEGATIVE_INFINITY
  return asked
    .toSorted((a, b) => a.startedAt - b.startedAt)
    .map((turn) => {
      const prompt = prompts.findLast((at) => at <= turn.startedAt)
      // Earlier work after that prompt means it opened another turn, and this one's is not written.
      const opened =
        prompt !== undefined &&
        prompt > previous &&
        !calls.some((at) => at > prompt && at < turn.startedAt - FIRST_REQUEST_LEAD_MS)
      previous = opened ? prompt : turn.startedAt
      return { id: turn.id, startedAt: previous }
    })
}
