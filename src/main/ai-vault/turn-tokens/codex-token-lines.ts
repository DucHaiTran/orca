import { extractString } from '../../../shared/text/trimmed-string'
import {
  parseCodexUsageRecord,
  type CodexUsageParseContext
} from '../../codex-usage/codex-usage-record-parser'
import { asRecord } from '../parsing/session-record-fields'
import { addTokenCall, type TokenLedger } from './token-ledger'

const MAY_COUNT = /"(?:session_meta|turn_context|token_count)"/

/** Reads one Codex rollout; each `token_count` row bills the request before it. */
export function codexTokenLineReader(): (ledger: TokenLedger, line: string) => void {
  const context: CodexUsageParseContext = {
    sessionId: '',
    sessionCwd: null,
    currentCwd: null,
    currentModel: null,
    previousTotals: null
  }
  let effort: string | null = null
  return (ledger, line) => {
    if (!MAY_COUNT.test(line)) {
      return
    }
    const event = parseCodexUsageRecord(line, context)
    if (!event) {
      effort = line.includes('"turn_context"') ? turnEffort(line) : effort
      return
    }
    const at = Date.parse(event.timestamp)
    if (!Number.isFinite(at)) {
      return
    }
    ledger.lastAt = Math.max(ledger.lastAt, at)
    addTokenCall(ledger, {
      key: event.eventKey,
      at,
      // Codex counts cache reads inside its input.
      input: Math.max(0, event.inputTokens - event.cachedInputTokens),
      cacheWrite: 0,
      cacheRead: event.cachedInputTokens,
      output: event.outputTokens,
      ...(context.currentModel ? { model: context.currentModel } : {}),
      ...(effort ? { effort } : {})
    })
  }
}

function turnEffort(line: string): string | null {
  try {
    return extractString(asRecord(asRecord(JSON.parse(line))?.payload)?.effort)
  } catch {
    return null
  }
}
