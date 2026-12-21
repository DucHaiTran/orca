import { open, type FileHandle } from 'node:fs/promises'
import { asRecord } from '../parsing/session-record-fields'

// Claude writes a mode record at every launch; one that left code mode never returns, so the last one wins.
const CHUNK_BYTES = 256 * 1024
const MODE_MARKER = '"type":"repl-mode"'
const NEWLINE = 0x0a

function modeOfLine(line: string): boolean | null {
  if (!line.includes(MODE_MARKER)) {
    return null
  }
  try {
    const record = asRecord(JSON.parse(line))
    return record?.type === 'repl-mode' ? record.replMode === true : null
  } catch {
    // A prompt quoting the marker.
    return null
  }
}

/** The mode the last of these records states; null when none states one. */
export function claudeCodeModeOfLines(text: string): boolean | null {
  const lines = text.split('\n')
  for (let index = lines.length - 1; index >= 0; index--) {
    const mode = modeOfLine(lines[index]!)
    if (mode !== null) {
      return mode
    }
  }
  return null
}

/** Reads whole lines backwards from the end, so a record is never cut between two reads. */
export async function readClaudeTranscriptHandleCodeMode(
  handle: Pick<FileHandle, 'read'>,
  sizeBytes: number
): Promise<boolean> {
  let end = sizeBytes
  let carry = Buffer.alloc(0)
  while (end > 0) {
    const start = Math.max(0, end - CHUNK_BYTES)
    const chunk = Buffer.allocUnsafe(end - start)
    const { bytesRead } = await handle.read(chunk, 0, end - start, start)
    const joined = Buffer.concat([chunk.subarray(0, bytesRead), carry])
    end = start
    // The part before this chunk's first newline may continue in the chunk before it.
    const cut = start === 0 ? 0 : joined.indexOf(NEWLINE) + 1
    if (start > 0 && cut === 0) {
      carry = joined
      continue
    }
    const mode = claudeCodeModeOfLines(joined.toString('utf8', cut))
    if (mode !== null) {
      return mode
    }
    carry = joined.subarray(0, cut)
  }
  return false
}

/** The mode a saved Claude conversation runs in now; null when there is no transcript to say. */
export async function readClaudeTranscriptCodeMode(filePath: string): Promise<boolean | null> {
  let handle: FileHandle
  try {
    handle = await open(filePath, 'r')
  } catch {
    return null
  }
  try {
    return await readClaudeTranscriptHandleCodeMode(handle, (await handle.stat()).size)
  } finally {
    await handle.close()
  }
}
