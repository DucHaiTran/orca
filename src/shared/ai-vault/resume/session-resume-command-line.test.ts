import { describe, expect, it } from 'vitest'
import { hasSessionResumeCommand, sessionResumeCommandLine } from './session-resume-command-line'

describe('sessionResumeCommandLine', () => {
  it('writes each agent’s own resume form with the full id', () => {
    const id = '154913ab-2c1d-4e5f-9a0b-1c2d3e4f5a6b'
    expect(sessionResumeCommandLine('claude', id)).toBe(`claude --resume ${id}`)
    expect(sessionResumeCommandLine('codex', id)).toBe(`codex resume ${id}`)
    expect(sessionResumeCommandLine('opencode', id)).toBe(`opencode --session ${id}`)
  })

  it('has none for agents without one, or without an id', () => {
    expect(hasSessionResumeCommand('terminal')).toBe(false)
    expect(hasSessionResumeCommand(null)).toBe(false)
    expect(sessionResumeCommandLine('claude', '  ')).toBeNull()
    expect(sessionResumeCommandLine('not-an-agent', 'abc')).toBeNull()
  })
})
