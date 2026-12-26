import { useCallback } from 'react'
import { botGroupRouteHref } from '../../bots/bot-group-room-host'
import type { ExecutionHostId } from '../../../../src/shared/execution-host/execution-host'
import { workspaceRouteHref } from '../workspace-execution-host'
import type { RecentScreen } from './recent-screens'
import { useRecentNavigation } from './use-recent-navigation'

/** Opens a Recent row where it was: a session pane, a bot group, or a workspace screen. */
export function useOpenRecentScreen(): (entry: RecentScreen) => void {
  const { push, openSession } = useRecentNavigation()
  return useCallback(
    (entry: RecentScreen) => {
      const executionHost = entry.executionHost as ExecutionHostId | undefined
      const host = encodeURIComponent(entry.hostId)
      const target = encodeURIComponent(entry.targetId)
      const name = new URLSearchParams(entry.subtitle ? { name: entry.subtitle } : {}).toString()
      const query = name ? `?${name}` : ''
      switch (entry.kind) {
        case 'agent':
        case 'terminal':
        case 'bot':
        case 'workspace':
          openSession({
            hostId: entry.hostId,
            worktreeId: entry.targetId,
            ...(entry.subtitle ? { name: entry.subtitle } : {}),
            ...(entry.paneKey ? { paneKey: entry.paneKey } : {}),
            ...(executionHost ? { executionHost } : {}),
            standalone: true
          })
          return
        case 'group':
          push(botGroupRouteHref(entry.hostId, entry.targetId, executionHost))
          return
        case 'files':
          push(workspaceRouteHref(`/h/${host}/files/${target}${query}`, executionHost))
          return
        case 'agentHistory':
          push(workspaceRouteHref(`/h/${host}/agent-history/${target}${query}`, executionHost))
          return
        case 'gitGraph': {
          const params = new URLSearchParams({
            ...(entry.subtitle ? { name: entry.subtitle } : {}),
            tab: 'graph'
          })
          push(
            workspaceRouteHref(
              `/h/${host}/source-control/${target}?${params.toString()}`,
              executionHost
            )
          )
        }
      }
    },
    [openSession, push]
  )
}
