import type { FileHandle } from 'node:fs/promises'
import { isKnownHarnessInjectedUserTurnText } from '../../../shared/agent-session/journal/harness-injected-user-turns'
import { asRecord } from '../parsing/session-record-fields'
import { extractMessageText } from '../parsing/session-scanner-text-normalization'
import { timestampMs } from '../parsing/session-record-time'

// A long tool run can sit between the last prompt and the end, so the window grows, up to a bound.
const TAIL_WINDOWS = [256 * 1024, 2 * 1024 * 1024, 16 * 1024 * 1024]
const PROMPT_MARKERS = ['"user"', '"user_message"', '"user.message"', '"enqueue"']

function isPromptText(text: string | null): boolean {
  return Boolean(text?.trim()) && !isKnownHarnessInjectedUserTurnText(text ?? '')
}

/** When this transcript line is a prompt the user sent, its time. */
export function transcriptPromptTime(line: string): number | null {
  if (!PROMPT_MARKERS.some((marker) => line.includes(marker))) {
    return null
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(line)
  } catch {
    return null
  }
  const record = asRecord(parsed)
  if (!record) {
    return null
  }
  const payload = asRecord(record.payload)
  const prompt =
    record.type === 'user'
      ? // Tool results are user records too, but carry no text of their own.
        record.isMeta !== true &&
        record.isSidechain !== true &&
        isPromptText(extractMessageText(record.message))
      : record.type === 'queue-operation'
        ? record.operation === 'enqueue' &&
          typeof record.content === 'string' &&
          isPromptText(record.content)
        : record.type === 'user.message' ||
          (record.type === 'event_msg' && payload?.type === 'user_message')
  if (!prompt) {
    return null
  }
  const at = timestampMs(record.timestamp)
  return Number.isFinite(at) ? at : null
}

/** The newest prompt's time, read backwards from the end of a JSONL transcript. */
export async function readTranscriptLastPromptAt(
  handle: Pick<FileHandle, 'read'>,
  sizeBytes: number
): Promise<number | null> {
  for (const window of TAIL_WINDOWS) {
    const length = Math.min(window, sizeBytes)
    const start = sizeBytes - length
    const buffer = Buffer.allocUnsafe(length)
    const { bytesRead } = await handle.read(buffer, 0, length, start)
    const lines = buffer.toString('utf8', 0, bytesRead).split('\n')
    // The first line of a window that starts mid-file is cut.
    for (let index = lines.length - 1; index >= (start > 0 ? 1 : 0); index--) {
      const at = transcriptPromptTime(lines[index] ?? '')
      if (at !== null) {
        return at
      }
    }
    if (start === 0) {
      return null
    }
  }
  return null
}
