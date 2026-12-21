import { isAiVaultAgent } from '../contracts/ai-vault-types'
import { buildAiVaultResumeCommand } from './ai-vault-resume-command'

/** Whether the agent has a CLI form that resumes a session by its id. */
export function hasSessionResumeCommand(agent: string | null | undefined): boolean {
  return Boolean(agent && isAiVaultAgent(agent) && agent !== 'antigravity')
}

/** What a user pastes in a terminal to pick the session up again, e.g. `claude --resume <id>`. */
export function sessionResumeCommandLine(
  agent: string | null | undefined,
  sessionId: string | null | undefined
): string | null {
  const id = sessionId?.trim()
  if (!agent || !id || !hasSessionResumeCommand(agent) || !isAiVaultAgent(agent)) {
    return null
  }
  const line = buildAiVaultResumeCommand({ agent, sessionId: id, cwd: null, platform: 'linux' })
  // An id of plain characters reads as the CLI prints it; anything else stays quoted.
  return /^[\w.:-]+$/.test(id) ? line.replace(`'${id}'`, id) : line
}
