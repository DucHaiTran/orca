import { extractString } from '../../../shared/text/trimmed-string'
import { asRecord } from '../parsing/session-record-fields'
import { addTokenCall, tokenCount, type TokenLedger } from './token-ledger'

const MAY_COUNT = /"usage"|"thinking_level_change"|"role":\s?"user"/

/** Reads one OMP session file, whose assistant rows bill themselves and whose effort changes are rows. */
export function ompTokenLineReader(): (ledger: TokenLedger, line: string) => void {
  let effort: string | null = null
  return (ledger, line) => {
    if (!MAY_COUNT.test(line)) {
      return
    }
    let record: Record<string, unknown> | null
    try {
      record = asRecord(JSON.parse(line))
    } catch {
      return
    }
    if (record?.type === 'thinking_level_change') {
      effort = extractString(record.thinkingLevel)
      return
    }
    const message = asRecord(record?.message)
    const usage = asRecord(message?.usage)
    const at = Date.parse(extractString(record?.timestamp) ?? '')
    if (message?.role === 'user' && Number.isFinite(at)) {
      ledger.prompts.push(at)
      return
    }
    if (message?.role !== 'assistant' || !usage || !Number.isFinite(at)) {
      return
    }
    ledger.lastAt = Math.max(ledger.lastAt, at)
    const model = extractString(message.model)
    addTokenCall(ledger, {
      key: extractString(record?.id),
      at,
      input: tokenCount(usage.input),
      cacheWrite: tokenCount(usage.cacheWrite),
      cacheRead: tokenCount(usage.cacheRead),
      output: tokenCount(usage.output),
      ...(model ? { model } : {}),
      ...(effort ? { effort } : {})
    })
  }
}
