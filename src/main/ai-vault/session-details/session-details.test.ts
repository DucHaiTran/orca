import { mkdtemp, open, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { claudeCodeModeOfLines, readClaudeTranscriptCodeMode } from './claude-transcript-code-mode'
import { readTranscriptLastPromptAt } from './transcript-last-prompt'

const PROMPT_AT = '2026-12-20T08:00:00.000Z'
const line = (record: Record<string, unknown>) => `${JSON.stringify(record)}\n`
const prompt = (text: string, timestamp: string, extra = {}) =>
  line({ type: 'user', timestamp, message: { role: 'user', content: text }, ...extra })
const toolResult = (size: number, timestamp: string) =>
  line({
    type: 'user',
    timestamp,
    message: {
      role: 'user',
      content: [{ type: 'tool_result', tool_use_id: 't', content: 'x'.repeat(size) }]
    }
  })

let dir: string
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'orca-session-details-'))
})
afterEach(() => rm(dir, { recursive: true, force: true }))

async function lastPromptAt(content: string): Promise<string | null> {
  const path = join(dir, 'session.jsonl')
  await writeFile(path, content)
  const handle = await open(path, 'r')
  try {
    const at = await readTranscriptLastPromptAt(handle, (await handle.stat()).size)
    return at === null ? null : new Date(at).toISOString()
  } finally {
    await handle.close()
  }
}

describe('readTranscriptLastPromptAt', () => {
  it('skips tool results, injected turns and subagent prompts after the last real prompt', async () => {
    const later = '2026-12-20T09:00:00.000Z'
    expect(
      await lastPromptAt(
        prompt('first', '2026-12-20T07:00:00.000Z') +
          prompt('fix the build', PROMPT_AT) +
          toolResult(10, later) +
          prompt('<system-reminder>note</system-reminder>', later) +
          prompt('meta', later, { isMeta: true }) +
          prompt('to a subagent', later, { isSidechain: true })
      )
    ).toBe(PROMPT_AT)
  })

  it('finds a prompt that sits before the first tail window', async () => {
    const later = '2026-12-20T09:00:00.000Z'
    expect(
      await lastPromptAt(prompt('đầu tiên', PROMPT_AT) + toolResult(400 * 1024, later).repeat(3))
    ).toBe(PROMPT_AT)
  })

  it('reads a Codex rollout', async () => {
    expect(
      await lastPromptAt(
        line({
          timestamp: PROMPT_AT,
          type: 'event_msg',
          payload: { type: 'user_message', message: 'hi' }
        }) + line({ timestamp: PROMPT_AT, type: 'event_msg', payload: { type: 'token_count' } })
      )
    ).toBe(PROMPT_AT)
  })
})

describe('claude code mode', () => {
  it('trusts only the mode record, not a prompt that quotes it', () => {
    const quoted = prompt('why is {"type":"repl-mode","replMode":true} here?', PROMPT_AT)
    expect(claudeCodeModeOfLines(quoted)).toBe(null)
    expect(claudeCodeModeOfLines(quoted + line({ type: 'repl-mode', replMode: true }))).toBe(true)
  })

  it('follows the last mode record, since a conversation that left code mode stays out', async () => {
    const on = line({ type: 'repl-mode', replMode: true })
    const off = line({ type: 'repl-mode', replMode: false })
    // Far apart, so the backward read crosses chunks and joins the record cut between them.
    const filler = prompt('x'.repeat(300 * 1024), PROMPT_AT)
    const file = join(dir, 'left.jsonl')
    await writeFile(file, on + filler + on + filler + off + filler)
    expect(await readClaudeTranscriptCodeMode(file)).toBe(false)
    await writeFile(file, off + filler + on + filler.repeat(2))
    expect(await readClaudeTranscriptCodeMode(file)).toBe(true)
    await writeFile(file, filler)
    expect(await readClaudeTranscriptCodeMode(file)).toBe(false)
  })

  it('answers null when there is no transcript', async () => {
    expect(await readClaudeTranscriptCodeMode(join(dir, 'missing.jsonl'))).toBeNull()
  })
})
