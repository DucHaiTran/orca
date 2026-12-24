import { baseModelId } from '../../../shared/agent-session/options/model-catalog/model-id-label'
import { extractString } from '../../../shared/text/trimmed-string'
import { buildClaudeUsageDedupeKey } from '../../claude-usage/claude-usage-dedupe-key'
import { asRecord } from '../parsing/session-record-fields'
import { addTokenCall, tokenCount, type TokenLedger } from './token-ledger'

// Cheap tests that skip parsing the tool output and request snapshots that make up most of a transcript.
const MAY_COUNT = /"type":\s?"(?:assistant|cost-state)"|"compact_boundary"/
const MAY_PROMPT = /"type":\s?"user"/
const TOOL_RESULT = '"tool_result"'

function parsed(line: string): Record<string, unknown> | null {
  try {
    return asRecord(JSON.parse(line))
  } catch {
    return null
  }
}

/** Claude Code's transcript, main or subagent. */
export function readClaudeTokenLine(ledger: TokenLedger, line: string): void {
  if (!MAY_COUNT.test(line) && !(MAY_PROMPT.test(line) && !line.includes(TOOL_RESULT))) {
    return
  }
  const record = parsed(line)
  if (!record) {
    return
  }
  const at = Date.parse(extractString(record.timestamp) ?? '')
  if (Number.isFinite(at)) {
    ledger.lastAt = Math.max(ledger.lastAt, at)
  }
  if (record.type === 'cost-state') {
    readRunningTotal(ledger, record)
    return
  }
  if (!Number.isFinite(at)) {
    return
  }
  if (record.type === 'user' && record.isMeta !== true) {
    ledger.prompts.push(at)
  } else if (record.type === 'system' && record.subtype === 'compact_boundary') {
    const facts = asRecord(record.compactMetadata)
    const trigger = extractString(facts?.trigger)
    const before = tokenCount(facts?.preTokens)
    const after = tokenCount(facts?.postTokens)
    const model = ledger.calls.at(-1)?.model
    ledger.compactions.push({
      at,
      ...(model ? { model } : {}),
      ...(trigger ? { trigger } : {}),
      ...(before ? { tokensBefore: before } : {}),
      ...(after ? { tokensAfter: after } : {})
    })
  } else if (record.type === 'assistant') {
    readAssistantLine(ledger, record, at)
  }
}

function readAssistantLine(ledger: TokenLedger, record: Record<string, unknown>, at: number): void {
  const message = asRecord(record.message)
  const usage = asRecord(message?.usage)
  if (!usage) {
    return
  }
  const model = extractString(message?.model)
  const effort = extractString(record.perTurnEffort) ?? extractString(record.effort)
  addTokenCall(ledger, {
    key: buildClaudeUsageDedupeKey({
      uuid: extractString(record.uuid),
      requestId: extractString(record.requestId),
      message: { id: extractString(message?.id) }
    }),
    at,
    input: tokenCount(usage.input_tokens),
    cacheWrite: tokenCount(usage.cache_creation_input_tokens),
    cacheRead: tokenCount(usage.cache_read_input_tokens),
    output: tokenCount(usage.output_tokens),
    ...(model && model !== '<synthetic>' ? { model } : {}),
    ...(effort ? { effort } : {})
  })
}

function readRunningTotal(ledger: TokenLedger, record: Record<string, unknown>): void {
  const models: (typeof ledger.totals)[number]['models'] = {}
  for (const [name, value] of Object.entries(asRecord(record.modelUsage) ?? {})) {
    const usage = asRecord(value)
    const key = baseModelId(name)
    const sum = (models[key] ??= { input: 0, cacheWrite: 0, cacheRead: 0, output: 0 })
    sum.input += tokenCount(usage?.inputTokens)
    sum.cacheWrite += tokenCount(usage?.cacheCreationInputTokens)
    sum.cacheRead += tokenCount(usage?.cacheReadInputTokens)
    sum.output += tokenCount(usage?.outputTokens)
  }
  // The row carries no time of its own; it counts what was written before it.
  ledger.totals.push({ at: ledger.lastAt, startedAt: tokenCount(record.startTime), models })
}
