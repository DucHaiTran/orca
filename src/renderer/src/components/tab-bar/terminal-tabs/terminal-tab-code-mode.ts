import type { AgentStatusEntry } from '../../../../../shared/agent-status/contracts/agent-status-types'

/** Whether any pane of the tab (a chat's tab id is its conversation's) reports Claude's code mode. */
export function tabRunsCodeMode(
  agentStatusByPaneKey: ReadonlyMap<string, AgentStatusEntry> | undefined,
  tabId: string
): boolean {
  if (!agentStatusByPaneKey) {
    return false
  }
  const prefix = `${tabId}:`
  for (const [paneKey, entry] of agentStatusByPaneKey) {
    if (entry.codeMode && (entry.paneKey || paneKey).startsWith(prefix)) {
      return true
    }
  }
  return false
}
