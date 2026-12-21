import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { claudeLaunchCodeMode } from './claude-code-mode-launch'
import { claudeOptionsCodeMode, withClaudeCodeModeSettings } from './claude-code-mode-settings'
import { codeModeResumeChange } from '../../../../shared/agent-session/options/code-mode/agent-session-code-mode'

const ENV = { CLAUDE_CODE_EXPERIMENTAL_CODE_MODE: '1' }
const dirs: string[] = []

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function claudeHome(transcripts: Record<string, boolean | null>) {
  const configDir = await mkdtemp(join(tmpdir(), 'orca-code-mode-'))
  dirs.push(configDir)
  const cwd = '/work/repo'
  const bucket = join(configDir, 'projects', cwd.replace(/[^a-zA-Z0-9]/g, '-'))
  await mkdir(bucket, { recursive: true })
  for (const [id, replMode] of Object.entries(transcripts)) {
    const head = replMode === null ? [] : [{ type: 'repl-mode', replMode }]
    const lines = [...head, { type: 'user', sessionId: id, message: { content: 'hi' } }]
    await writeFile(join(bucket, `${id}.jsonl`), lines.map((l) => JSON.stringify(l)).join('\n'))
  }
  return { claudeConfigDir: configDir, cwd }
}

describe('claude code mode launch', () => {
  it('lets the transcript decide a continued conversation, and the chat a new one', async () => {
    const home = await claudeHome({ coded: true, plain: null, off: false })
    const mode = (stored: string | undefined, continues: string | null) =>
      claudeLaunchCodeMode({ stored, continues, ...home })
    await expect(mode('false', 'coded')).resolves.toBe(true)
    await expect(mode('true', 'plain')).resolves.toBe(false)
    await expect(mode('true', 'off')).resolves.toBe(false)
    await expect(mode('true', null)).resolves.toBe(true)
    await expect(mode(undefined, null)).resolves.toBe(false)
    // No transcript to read: the chat's own choice stands.
    await expect(mode('true', 'missing')).resolves.toBe(true)
  })

  it('puts the switch in Claude settings, keeping what is already there', () => {
    expect(withClaudeCodeModeSettings(false, { settings: { a: 1 } } as never)).toEqual({
      settings: { a: 1 }
    })
    expect(
      withClaudeCodeModeSettings(true, { settings: { a: 1, env: { X: 'y' } } } as never)
    ).toEqual({ settings: { a: 1, env: { X: 'y', ...ENV } }, settingsDelivery: 'argv' })
    const fromArgs = withClaudeCodeModeSettings(true, {
      extraArgs: { settings: '{"model":"m"}', verbose: null }
    } as never)
    expect(fromArgs.extraArgs).toEqual({
      verbose: null,
      settings: JSON.stringify({ model: 'm', env: ENV })
    })
    expect(() =>
      withClaudeCodeModeSettings(true, { extraArgs: { settings: '/etc/claude.json' } } as never)
    ).toThrow(/--settings file/)
    // The entrypoint follows the same settings, from either place.
    expect(claudeOptionsCodeMode(fromArgs)).toBe(true)
    expect(claudeOptionsCodeMode({ settings: { env: ENV } } as never)).toBe(true)
    expect(claudeOptionsCodeMode({ settings: { a: 1 } } as never)).toBe(false)
  })

  it('asks before a resumed conversation changes the chat’s mode, either way', () => {
    expect(codeModeResumeChange({ codeMode: true }, { agent: 'claude' })).toBe('leaves-code-mode')
    expect(codeModeResumeChange({}, { agent: 'claude', codeMode: true })).toBe('enters-code-mode')
    expect(codeModeResumeChange({ codeMode: true }, { agent: 'claude', codeMode: true })).toBe(null)
    expect(codeModeResumeChange({ codeMode: true }, { agent: 'codex' })).toBe(null)
    expect(codeModeResumeChange(null, { agent: 'claude', codeMode: true })).toBe(null)
  })
})
