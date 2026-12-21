import { useEffect } from 'react'
import { chatPaneKeySessionId } from '../../../../src/shared/agent-session/view/chat-pane-address'
import {
  publishRecentLiveSessions,
  type RecentLiveSession
} from '../../navigation/recent/recent-live-sessions'
import { agentRowTimeAt, agentSessionTitle } from '../../worktree/agent-lineage/agent-row-display'
import type { Worktree } from '../../worktree/workspace-list/workspace-list-types'
import { unlistedTerminalTabs, type WorkspaceTerminalTabs } from './use-workspace-terminal-tabs'

/** Hands the host's open agents and terminals to the Recent list, which lists them beside what was opened here. */
export function usePublishRecentLiveSessions(
  hostId: string,
  worktrees: readonly Worktree[],
  terminalTabs: WorkspaceTerminalTabs
): void {
  useEffect(() => {
    const sessions: RecentLiveSession[] = worktrees.flatMap((row) => {
      const workspace = row.displayName || row.repo
      const owner = row.botOwner && !row.botOwner.released ? row.botOwner.botId : undefined
      const base = {
        hostId,
        targetId: row.worktreeId,
        workspace,
        path: row.path,
        ...(owner ? { botOwnerId: owner } : {})
      }
      const agents = (row.agents ?? [])
        .filter((agent) => agent.parentPaneKey === null)
        .map((agent): RecentLiveSession => ({
          ...base,
          kind: 'agent',
          paneKey: agent.paneKey,
          title:
            agentSessionTitle(agent) ||
            agent.prompt.trim().slice(0, 120) ||
            (chatPaneKeySessionId(agent.paneKey) ? 'Chat' : 'Agent'),
          agent,
          at: agentRowTimeAt(agent) || agent.updatedAt
        }))
      const terminals = unlistedTerminalTabs(row, terminalTabs?.get(row.worktreeId) ?? []).map(
        (tab): RecentLiveSession => ({
          ...base,
          kind: 'terminal',
          paneKey: tab.paneKey,
          title: tab.title || 'Terminal',
          at: 0
        })
      )
      return [...agents, ...terminals]
    })
    publishRecentLiveSessions(hostId, sessions)
  }, [hostId, terminalTabs, worktrees])
}
