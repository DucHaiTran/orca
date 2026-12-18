import { useCallback } from 'react'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import { workspaceRouteExecutionHost } from '../../worktree/execution-hosts/execution-host-scoped-rpc-client'
import type { Worktree } from '../../worktree/workspace-list/workspace-list-types'

export type WorktreeQuickScreen = 'files' | 'agentHistory' | 'gitGraph'

/** A row's quick buttons: its Files, Agent history or Git Graph, on the server the row runs on. */
export function useOpenWorktreeScreen({
  client,
  hostCapabilities,
  hostId,
  navigateFromHostList
}: {
  client: RpcClient | null
  hostCapabilities: readonly string[]
  hostId: string | undefined
  navigateFromHostList: (target: string) => void
}) {
  return useCallback(
    (
      item: Pick<Worktree, 'worktreeId' | 'hostId' | 'displayName' | 'repo'>,
      screen: WorktreeQuickScreen
    ) => {
      const routeHost = workspaceRouteExecutionHost(client, hostCapabilities, item.hostId)
      if (routeHost === null) {
        return
      }
      const params = new URLSearchParams({
        name: item.displayName || item.repo,
        ...(screen === 'gitGraph' ? { origin: 'host', tab: 'graph' } : {}),
        ...(routeHost ? { executionHost: routeHost } : {})
      })
      const path =
        screen === 'files'
          ? 'files'
          : screen === 'agentHistory'
            ? 'agent-history'
            : 'source-control'
      navigateFromHostList(
        `/h/${encodeURIComponent(hostId ?? '')}/${path}/${encodeURIComponent(item.worktreeId)}?${params.toString()}`
      )
    },
    [client, hostCapabilities, hostId, navigateFromHostList]
  )
}
