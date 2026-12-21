import { join } from 'node:path'
import { readClaudeTranscriptCodeMode } from '../../../ai-vault/session-details/claude-transcript-code-mode'
import { resolveSessionFilePath } from '../../../native-chat/session-file-resolver'
import type { AgentSessionRewindFork } from '../../../../shared/agent-session/lifecycle/rewind/agent-session-rewind'

/** The conversation a launch continues: its own resumed one, else a rewind's source, else none. */
export function claudeLaunchContinues(
  resumed: string | null,
  fork: Pick<AgentSessionRewindFork, 'sourceSessionId' | 'throughEntryId'> | null | undefined
): string | null {
  return resumed ?? (fork?.throughEntryId ? fork.sourceSessionId : null)
}

/** A conversation keeps the mode its transcript records; only a new one takes the chat's choice. */
export async function claudeLaunchCodeMode(input: {
  stored: string | undefined
  /** The Claude session this launch continues, or null for a new conversation. */
  continues: string | null
  claudeConfigDir: string
  cwd: string
}): Promise<boolean> {
  const transcript = input.continues
    ? await resolveSessionFilePath('claude', input.continues, {
        claudeProjectsDir: join(input.claudeConfigDir, 'projects'),
        cwd: input.cwd
      })
    : null
  const recorded = transcript ? await readClaudeTranscriptCodeMode(transcript) : null
  return recorded ?? input.stored === 'true'
}
