import { useAppStore } from '@/store/index'
import { appStoreActions } from '@/store/actions'
import { resolvePaneAgentSessionId } from '@/lib/agent-session/identity/pane-agent-session-id'
import { isAiVaultAgent } from '../../../../../shared/ai-vault/contracts/ai-vault-types'
import type { AiVaultSessionDetailsArgs } from '../../../../../shared/ai-vault/contracts/ai-vault-session-details'

export type SessionDetailsModalRequest = {
  worktreeId: string
  /** The id as this window already knows it, shown while the host reads the rest. */
  knownSessionId: string | null
  args: AiVaultSessionDetailsArgs
}

export function openSessionDetailsModal(request: SessionDetailsModalRequest): void {
  appStoreActions.openModal('session-details', { request })
}

/** Opens the details of the agent session one terminal pane runs or last ran. */
export function openPaneSessionDetails(paneKey: string, worktreeId: string): void {
  const state = useAppStore.getState()
  const sessionId = resolvePaneAgentSessionId(state, paneKey)
  const live = state.agentStatusByPaneKey.get(paneKey)
  const saved = state.sleepingAgentSessionsByPaneKey[paneKey]
  const agent = live?.providerSession ? live.agentType : saved?.agent
  const transcriptPath = (live?.providerSession ?? saved?.providerSession)?.transcriptPath
  if (sessionId && agent && isAiVaultAgent(agent)) {
    openSessionDetailsModal({
      worktreeId,
      knownSessionId: sessionId,
      args: { agent, sessionId, ...(transcriptPath ? { transcriptPath } : {}) }
    })
  }
}
