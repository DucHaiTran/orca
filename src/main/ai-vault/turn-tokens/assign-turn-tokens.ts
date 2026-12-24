import { baseModelId } from '../../../shared/agent-session/options/model-catalog/model-id-label'
import type {
  AiVaultTokenCompaction,
  AiVaultTokenCounts,
  AiVaultTokenUse,
  AiVaultTurnTokens,
  AiVaultTurnTokensResult
} from '../../../shared/ai-vault/contracts/ai-vault-turn-tokens'
import {
  billedTokens,
  type LedgerCompaction,
  type TokenCall,
  type TokenLedger
} from './token-ledger'
import { turnsFromTheirPrompts, type AskedTurn } from './turn-starts'

/** One conversation file with the files of the subagents it started. */
export type ConversationLedgers = { main: TokenLedger; subagents: readonly TokenLedger[] }

type Tally = { use: AiVaultTokenUse; seen: Set<string> }

const FIELDS = ['input', 'cacheWrite', 'cacheRead', 'output'] as const
// The summary's own instructions come on top of the context.
const COMPACTION_READ_SLACK = 1.1
const noTokens = (): AiVaultTokenCounts => ({ input: 0, cacheWrite: 0, cacheRead: 0, output: 0 })
const newTally = (): Tally => ({
  use: { calls: 0, tokens: noTokens(), models: [] },
  seen: new Set()
})

function add(to: AiVaultTokenCounts, counts: AiVaultTokenCounts, sign = 1): void {
  for (const field of FIELDS) {
    to[field] += sign * counts[field]
  }
}

function count({ use, seen }: Tally, call: TokenCall): void {
  use.calls += 1
  add(use.tokens, call)
  const pair = `${call.model ?? ''}\0${call.effort ?? ''}`
  if ((call.model || call.effort) && !seen.has(pair)) {
    seen.add(pair)
    use.models.push({
      ...(call.model ? { model: call.model } : {}),
      ...(call.effort ? { effort: call.effort } : {})
    })
  }
}

/** The newest turn that had begun by then; null before the first. */
function turnIndexAt(turns: readonly AskedTurn[], at: number): number | null {
  let low = 0
  let high = turns.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (turns[middle]!.startedAt <= at) {
      low = middle + 1
    } else {
      high = middle
    }
  }
  return low === 0 ? null : low - 1
}

const contextOf = (call: TokenCall): number => call.input + call.cacheWrite + call.cacheRead

/** Shares out what a chat's transcripts bill. A call belongs to the turn running when it was made; a
 *  subagent's to the turn running when it was handed that work, however long it goes on after. */
export function assignTurnTokens(
  conversations: readonly ConversationLedgers[],
  askedTurns: readonly AskedTurn[]
): AiVaultTurnTokensResult {
  const turns = turnsFromTheirPrompts(
    askedTurns,
    conversations.map(({ main }) => main)
  )
  const perTurn = turns.map(() => ({
    main: newTally(),
    subagents: newTally(),
    agents: new Set<TokenLedger>(),
    compactions: [] as AiVaultTokenCompaction[],
    context: undefined as { at: number; tokens: number } | undefined
  }))
  const session = { main: newTally(), subagents: newTally(), agents: 0, compactions: 0 }
  const unlisted = noTokens()
  let hasUnlisted = false
  let context: { at: number; tokens: number } | undefined
  // A resumed or forked conversation can copy earlier rows into a new file.
  const counted = new Set<string>()
  const isNew = (call: TokenCall): boolean => {
    if (call.key === null) {
      return true
    }
    const fresh = !counted.has(call.key)
    counted.add(call.key)
    return fresh
  }
  const seenCompactions = new Set<number>()

  for (const { main, subagents } of conversations) {
    for (const call of main.calls) {
      if (!isNew(call)) {
        continue
      }
      count(session.main, call)
      const read = { at: call.at, tokens: contextOf(call) }
      context = !context || context.at <= read.at ? read : context
      const turn = perTurn[turnIndexAt(turns, call.at) ?? -1]
      if (turn) {
        count(turn.main, call)
        turn.context = read
      }
    }
    const estimates = compactionEstimates(main, subagents)
    main.compactions.forEach((compaction, index) => {
      if (seenCompactions.has(compaction.at)) {
        return
      }
      seenCompactions.add(compaction.at)
      session.compactions += 1
      if (compaction.tokensAfter && (!context || context.at <= compaction.at)) {
        context = { at: compaction.at, tokens: compaction.tokensAfter }
      }
      const turn = perTurn[turnIndexAt(turns, compaction.at) ?? -1]
      const { at: _at, model: _model, ...facts } = compaction
      const estimated = estimates[index]
      turn?.compactions.push(estimated ? { ...facts, estimated } : facts)
    })
    for (const subagent of subagents) {
      let counts = false
      for (const call of subagent.calls) {
        if (!isNew(call)) {
          continue
        }
        counts = true
        count(session.subagents, call)
        const handedAt = subagent.prompts.findLast((at) => at <= call.at) ?? call.at
        const turn = perTurn[turnIndexAt(turns, handedAt) ?? -1]
        if (turn) {
          count(turn.subagents, call)
          turn.agents.add(subagent)
        }
      }
      session.agents += counts ? 1 : 0
    }
    const rest = unlistedAt(main, subagents, main.totals.length - 1)
    if (rest) {
      hasUnlisted = true
      for (const counts of Object.values(rest)) {
        add(unlisted, counts)
      }
    }
  }

  const billed = session.main.use.calls + session.subagents.use.calls + session.compactions > 0
  return {
    turns: perTurn.flatMap((turn, index): AiVaultTurnTokens[] =>
      turn.main.use.calls + turn.subagents.use.calls + turn.compactions.length === 0
        ? []
        : [
            {
              id: turns[index]!.id,
              main: turn.main.use,
              ...(turn.agents.size > 0
                ? { subagents: { ...turn.subagents.use, agents: turn.agents.size } }
                : {}),
              ...(turn.compactions.length > 0 ? { compactions: turn.compactions } : {}),
              ...(turn.context ? { contextTokens: turn.context.tokens } : {})
            }
          ]
    ),
    session: billed
      ? {
          main: session.main.use,
          ...(session.agents > 0
            ? { subagents: { ...session.subagents.use, agents: session.agents } }
            : {}),
          compactions: session.compactions,
          ...(hasUnlisted && billedTokens(unlisted) > 0 ? { unlisted } : {}),
          ...(context ? { contextTokens: context.tokens } : {})
        }
      : null
  }
}

/** The agent's running total less the calls written by then, per model; null where it does not cover them. */
function unlistedAt(
  main: TokenLedger,
  subagents: readonly TokenLedger[],
  index: number
): Record<string, AiVaultTokenCounts> | null {
  const total = main.totals[index]
  if (!total) {
    return null
  }
  const rest: Record<string, AiVaultTokenCounts> = {}
  for (const [model, counts] of Object.entries(total.models)) {
    rest[model] = { ...counts }
  }
  for (const ledger of [main, ...subagents]) {
    for (const call of ledger.calls) {
      if (call.at > total.at) {
        continue
      }
      const counts = rest[baseModelId(call.model ?? '')]
      if (!counts) {
        return null
      }
      add(counts, call, -1)
    }
  }
  return Object.values(rest).every((counts) => FIELDS.every((field) => counts[field] >= 0))
    ? rest
    : null
}

/** What each compaction cost, where it is the only one between two of the agent's running totals.
 *  Reading more than the context it summarized means other unlisted calls are mixed in: then unknown. */
function compactionEstimates(
  main: TokenLedger,
  subagents: readonly TokenLedger[]
): (AiVaultTokenCounts | undefined)[] {
  const rests = new Map<number, Record<string, AiVaultTokenCounts> | null>()
  const restAt = (index: number) => {
    if (!rests.has(index)) {
      rests.set(index, unlistedAt(main, subagents, index))
    }
    return rests.get(index) ?? null
  }
  return main.compactions.map((compaction: LedgerCompaction) => {
    const next = main.totals.findIndex((total) => total.at >= compaction.at)
    const previous = main.totals[next - 1]
    const after = main.totals[next]
    if (!previous || !after || previous.startedAt !== after.startedAt || !compaction.model) {
      return undefined
    }
    const between = main.compactions.filter(
      (other) => other.at > previous.at && other.at <= after.at
    )
    const model = baseModelId(compaction.model)
    const spent = restAt(next)?.[model]
    const known = restAt(next - 1)?.[model]
    if (between.length !== 1 || !spent || !known) {
      return undefined
    }
    const cost = { ...spent }
    add(cost, known, -1)
    const read = cost.input + cost.cacheWrite + cost.cacheRead
    return FIELDS.every((field) => cost[field] >= 0) &&
      cost.output > 0 &&
      read <= (compaction.tokensBefore ?? 0) * COMPACTION_READ_SLACK
      ? cost
      : undefined
  })
}
