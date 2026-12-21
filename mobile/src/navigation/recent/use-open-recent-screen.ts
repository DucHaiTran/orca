import { useCallback } from 'react'
import { useRouter } from 'expo-router'
import { useOpenMobileSession } from '../../session/use-open-mobile-session'
import { botGroupRouteHref } from '../../bots/bot-group-room-host'
import type { ExecutionHostId } from '../../../../src/shared/execution-host/execution-host'
import { workspaceRouteHref } from '../workspace-execution-host'
import type { RecentScreen } from './recent-screens'

/** Opens a Recent row where it was: a session pane, a bot group, or a workspace screen. */
export function useOpenRecentScreen(): (entry: RecentScreen) => void {
  const router = useRouter()
  const openMobileSession = useOpenMobileSession()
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
          openMobileSession({
            hostId: entry.hostId,
            worktreeId: entry.targetId,
            ...(entry.subtitle ? { name: entry.subtitle } : {}),
            ...(entry.paneKey ? { paneKey: entry.paneKey } : {}),
            ...(executionHost ? { executionHost } : {}),
            standalone: true
          })
          return
        case 'group':
          router.push(botGroupRouteHref(entry.hostId, entry.targetId, executionHost))
          return
        case 'files':
          router.push(workspaceRouteHref(`/h/${host}/files/${target}${query}`, executionHost))
          return
        case 'agentHistory':
          router.push(
            workspaceRouteHref(`/h/${host}/agent-history/${target}${query}`, executionHost)
          )
          return
        case 'gitGraph': {
          const params = new URLSearchParams({
            ...(entry.subtitle ? { name: entry.subtitle } : {}),
            tab: 'graph'
          })
          router.push(
            workspaceRouteHref(
              `/h/${host}/source-control/${target}?${params.toString()}`,
              executionHost
            )
          )
        }
      }
    },
    [openMobileSession, router]
  )
}
