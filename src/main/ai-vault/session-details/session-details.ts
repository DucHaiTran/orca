import { open } from 'node:fs/promises'
import type {
  AiVaultSessionDetails,
  AiVaultSessionDetailsArgs
} from '../../../shared/ai-vault/contracts/ai-vault-session-details'
import { resolveSessionFilePath } from '../../native-chat/session-file-resolver'
import type { StructuredAgentSessionHost } from '../../native-chat/agent-session-wire/host/structured-agent-session-host'
import { chatTranscriptRefs } from './chat-transcript-refs'
import { readClaudeTranscriptHandleCodeMode } from './claude-transcript-code-mode'
import { readTranscriptLastPromptAt } from './transcript-last-prompt'

const NO_DETAILS: AiVaultSessionDetails = {
  agent: null,
  sessionId: null,
  sizeBytes: null,
  lastPromptAt: null,
  lastActivityAt: null,
  codeMode: null
}

/** Reads one session's size, last prompt and mode without parsing its whole transcript. */
export async function readAiVaultSessionDetails(
  args: AiVaultSessionDetailsArgs,
  host: StructuredAgentSessionHost | null
): Promise<AiVaultSessionDetails> {
  const ref =
    'chatSessionId' in args ? (await chatTranscriptRefs(args.chatSessionId, host)).at(-1) : args
  if (!ref) {
    return NO_DETAILS
  }
  const known = { ...NO_DETAILS, agent: ref.agent, sessionId: ref.sessionId }
  try {
    const filePath = await resolveSessionFilePath(ref.agent, ref.sessionId, {
      ...(ref.cwd ? { cwd: ref.cwd } : {}),
      ...(ref.transcriptPath ? { transcriptPath: ref.transcriptPath } : {})
    })
    if (!filePath) {
      return known
    }
    const handle = await open(filePath, 'r')
    try {
      const stats = await handle.stat()
      return {
        ...known,
        filePath,
        sizeBytes: stats.size,
        lastActivityAt: Math.trunc(stats.mtimeMs),
        lastPromptAt: await readTranscriptLastPromptAt(handle, stats.size),
        codeMode:
          ref.agent === 'claude'
            ? await readClaudeTranscriptHandleCodeMode(handle, stats.size)
            : null
      }
    } finally {
      await handle.close()
    }
  } catch (error) {
    console.warn('[ai-vault] could not read session details:', error)
    return known
  }
}
