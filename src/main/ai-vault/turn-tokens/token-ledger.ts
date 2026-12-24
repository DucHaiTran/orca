import type {
  AiVaultTokenCompaction,
  AiVaultTokenCounts
} from '../../../shared/ai-vault/contracts/ai-vault-turn-tokens'

/** One billed request, counted once however many transcript rows repeat it. */
export type TokenCall = AiVaultTokenCounts & {
  /** Null where the transcript names no request. */
  key: string | null
  at: number
  model?: string
  effort?: string
}

export type LedgerCompaction = AiVaultTokenCompaction & { at: number; model?: string }

/** The agent's own running total at one moment, by base model id. */
export type LedgerTotal = {
  at: number
  startedAt: number
  models: Record<string, AiVaultTokenCounts>
}

/** Everything one transcript bills, in file order. */
export type TokenLedger = {
  calls: TokenCall[]
  byKey: Map<string, TokenCall>
  compactions: LedgerCompaction[]
  totals: LedgerTotal[]
  /** When someone (a person, or a subagent's parent) last handed this transcript work. */
  prompts: number[]
  lastAt: number
}

export function createTokenLedger(): TokenLedger {
  return { calls: [], byKey: new Map(), compactions: [], totals: [], prompts: [], lastAt: 0 }
}

export function tokenCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0
}

export const billedTokens = (counts: AiVaultTokenCounts): number =>
  counts.input + counts.cacheWrite + counts.cacheRead + counts.output

/** A repeated request keeps its largest figures: rows written mid-stream can carry partial ones. */
export function addTokenCall(ledger: TokenLedger, call: TokenCall): void {
  if (billedTokens(call) <= 0) {
    return
  }
  const known = call.key === null ? undefined : ledger.byKey.get(call.key)
  if (known) {
    known.input = Math.max(known.input, call.input)
    known.cacheWrite = Math.max(known.cacheWrite, call.cacheWrite)
    known.cacheRead = Math.max(known.cacheRead, call.cacheRead)
    known.output = Math.max(known.output, call.output)
    known.model ??= call.model
    known.effort ??= call.effort
    return
  }
  ledger.calls.push(call)
  if (call.key !== null) {
    ledger.byKey.set(call.key, call)
  }
}
