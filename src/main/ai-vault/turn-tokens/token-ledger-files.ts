import {
  buildJsonlFileCheckpoint,
  openJsonlFileReader,
  resolveJsonlFileCheckpoint,
  validateJsonlFileReader,
  type JsonlFileCheckpoint
} from '../../usage/source-input/jsonl/jsonl-file-checkpoint'
import { visitJsonlLinesFromOffset } from '../../usage/source-input/jsonl/jsonl-line-offsets'
import { readClaudeTokenLine } from './claude-token-lines'
import { codexTokenLineReader } from './codex-token-lines'
import { ompTokenLineReader } from './omp-token-lines'
import { createTokenLedger, type TokenLedger } from './token-ledger'

export type LedgerAgent = 'claude' | 'codex' | 'omp'

type HeldLedger = {
  ledger: TokenLedger
  read: (ledger: TokenLedger, line: string) => void
  checkpoint: JsonlFileCheckpoint | null
  size: number
  mtimeMs: number
}

const MAX_HELD_FILES = 64
const held = new Map<string, HeldLedger>()
const reading = new Map<string, Promise<TokenLedger>>()

const LINE_READERS: Record<LedgerAgent, () => HeldLedger['read']> = {
  claude: () => readClaudeTokenLine,
  codex: codexTokenLineReader,
  omp: ompTokenLineReader
}

/** What a transcript bills. Kept between calls, so a growing file costs only its new lines. */
export function readTokenLedger(filePath: string, agent: LedgerAgent): Promise<TokenLedger> {
  const running = reading.get(filePath)
  if (running) {
    return running
  }
  const read = readFile(filePath, agent).finally(() => reading.delete(filePath))
  reading.set(filePath, read)
  return read
}

async function readFile(filePath: string, agent: LedgerAgent): Promise<TokenLedger> {
  for (;;) {
    const reader = await openJsonlFileReader(filePath)
    try {
      const { size, mtimeMs } = reader.stats
      const before = held.get(filePath)
      if (before && before.size === size && before.mtimeMs === mtimeMs) {
        return keep(filePath, before)
      }
      const verified =
        before?.checkpoint &&
        (await resolveJsonlFileCheckpoint(filePath, before.checkpoint, reader))
      const next: HeldLedger =
        before && verified
          ? before
          : {
              ledger: createTokenLedger(),
              read: LINE_READERS[agent](),
              checkpoint: null,
              size,
              mtimeMs
            }
      held.delete(filePath)
      let parsedBytes = verified ? verified.parsedBytes : 0
      await visitJsonlLinesFromOffset(
        filePath,
        parsedBytes,
        (line, endOffset, terminated) => {
          // A line still being written is read whole next time.
          if (terminated) {
            next.read(next.ledger, line)
            parsedBytes = endOffset
          }
        },
        reader
      )
      const checkpoint = await buildJsonlFileCheckpoint(filePath, parsedBytes, null, reader)
      if (!(await validateJsonlFileReader(reader, verified || null))) {
        continue
      }
      return keep(filePath, { ...next, checkpoint, size, mtimeMs })
    } finally {
      await reader.handle.close()
    }
  }
}

function keep(filePath: string, entry: HeldLedger): TokenLedger {
  held.delete(filePath)
  held.set(filePath, entry)
  for (const oldest of held.keys()) {
    if (held.size <= MAX_HELD_FILES) {
      break
    }
    held.delete(oldest)
  }
  return entry.ledger
}
