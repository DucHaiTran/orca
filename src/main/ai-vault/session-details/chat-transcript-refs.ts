import type { AiVaultSessionDetailsArgs } from '../../../shared/ai-vault/contracts/ai-vault-session-details'
import type { StructuredAgentSessionHost } from '../../native-chat/agent-session-wire/host/structured-agent-session-host'
import { structuredAgentRuntimeMetadata } from '../../runtime/agent-session/installation/structured-agent-runtime-metadata'
import { agentSessionPinnedLaunchDirectory } from '../../runtime/agent-session/records/agent-session-record-launch-directory'
import { isAiVaultAgent } from '../listing/session-list-result-validation'

export type TranscriptRef = Extract<AiVaultSessionDetailsArgs, { agent: unknown }>

/** Every conversation a chat has gone through, oldest first; the last is the one it runs now. */
export async function chatTranscriptRefs(
  chatSessionId: string,
  host: StructuredAgentSessionHost | null
): Promise<TranscriptRef[]> {
  const record = host?.deps.store.getRecord(chatSessionId)
  if (!record) {
    return []
  }
  const cwd =
    agentSessionPinnedLaunchDirectory(record) ??
    (await host?.deps.resolveWorkspacePath?.(record.location.workspaceId).catch(() => null))
  const refs = new Map<string, TranscriptRef>()
  for (const link of record.providerHandleChain) {
    const { agent } = link.handle
    const sessionId = structuredAgentRuntimeMetadata(agent)?.sessionHistory.rowSessionId(link)
    if (sessionId && isAiVaultAgent(agent)) {
      const key = `${agent}\0${sessionId}`
      refs.delete(key)
      refs.set(key, { agent, sessionId, ...(cwd ? { cwd } : {}) })
    }
  }
  return [...refs.values()]
}
