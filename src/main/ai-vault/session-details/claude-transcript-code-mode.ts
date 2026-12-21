import { open, type FileHandle } from 'node:fs/promises'
import { asRecord } from '../parsing/session-record-fields'

// Claude writes the mode among a conversation's first records and never changes it after.
const HEAD_BYTES = 64 * 1024
const MODE_MARKER = '"type":"repl-mode"'

/** The code mode a transcript's first records state; false when they state none. */
export function claudeCodeModeOfHead(head: string): boolean {
  for (const line of head.split('\n')) {
    if (!line.includes(MODE_MARKER)) {
      continue
    }
    try {
      const record = asRecord(JSON.parse(line))
      if (record?.type === 'repl-mode') {
        return record.replMode === true
      }
    } catch {
      // A line the window cut, or a prompt quoting the marker.
    }
  }
  return false
}

export async function readClaudeTranscriptHandleCodeMode(
  handle: Pick<FileHandle, 'read'>
): Promise<boolean> {
  const buffer = Buffer.allocUnsafe(HEAD_BYTES)
  const { bytesRead } = await handle.read(buffer, 0, HEAD_BYTES, 0)
  return claudeCodeModeOfHead(buffer.toString('utf8', 0, bytesRead))
}

/** The mode a saved Claude conversation runs in; null when there is no transcript to say. */
export async function readClaudeTranscriptCodeMode(filePath: string): Promise<boolean | null> {
  let handle: FileHandle
  try {
    handle = await open(filePath, 'r')
  } catch {
    return null
  }
  try {
    return await readClaudeTranscriptHandleCodeMode(handle)
  } finally {
    await handle.close()
  }
}
