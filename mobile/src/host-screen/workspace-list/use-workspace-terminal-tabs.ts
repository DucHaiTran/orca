import { useEffect, useMemo, useState } from 'react'
import * as z from 'zod'
import { makePaneKey } from '../../../../src/shared/workspace-layout/stable-pane-id'
import { salvagingArray } from '../../../../src/shared/validation/zod-salvage'
import { resolveMobileTerminalTabAgentId } from '../../session/tabs/mobile-terminal-tab-agent'
import type { ConnectionState } from '../../transport/connection/connection-state'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'

export type WorkspaceTerminalTab = { paneKey: string; title: string }

/** Plain terminals per worktree id; null on a host without `session.tabs.listAll`. */
export type WorkspaceTerminalTabs = ReadonlyMap<string, readonly WorkspaceTerminalTab[]> | null

const tabSchema = z.looseObject({
  type: z.string(),
  id: z.string(),
  title: z.string().catch(''),
  customTitle: z.string().nullish().catch(null),
  parentTabId: z.string().optional().catch(undefined),
  leafId: z.string().optional().catch(undefined),
  agentStatus: z
    .looseObject({ agentType: z.string().nullish(), state: z.string().optional() })
    .nullish()
    .catch(null),
  launchAgent: z.string().nullish().catch(null)
})

const inventorySchema = z.looseObject({
  snapshots: salvagingArray(
    z.looseObject({ worktree: z.string(), tabs: salvagingArray(tabSchema) })
  )
})

function plainTerminals(tabs: readonly z.infer<typeof tabSchema>[]): WorkspaceTerminalTab[] {
  return tabs.flatMap((tab) => {
    if (tab.type !== 'terminal' || !tab.leafId) {
      return []
    }
    const identity = {
      title: tab.title,
      customTitle: tab.customTitle,
      agentStatus: tab.agentStatus as never,
      launchAgent: tab.launchAgent as never
    }
    // Agent CLIs already have their own line with the agent's logo.
    if (resolveMobileTerminalTabAgentId(identity)) {
      return []
    }
    return [
      {
        paneKey: makePaneKey(tab.parentTabId ?? tab.id, tab.leafId),
        title: tab.customTitle?.trim() || tab.title.trim()
      }
    ]
  })
}

/** Each workspace's open terminals by title, reread whenever the host's terminal counts move. */
export function useWorkspaceTerminalTabs({
  client,
  connState,
  worktrees
}: {
  client: RpcClient | null
  connState: ConnectionState
  worktrees: readonly { worktreeId: string; liveTerminalCount: number }[]
}): WorkspaceTerminalTabs {
  const refreshKey = useMemo(
    () => worktrees.map((row) => `${row.worktreeId}:${row.liveTerminalCount}`).join('|'),
    [worktrees]
  )
  const [tabs, setTabs] = useState<WorkspaceTerminalTabs>(null)
  useEffect(() => {
    if (!client || connState !== 'connected') {
      return
    }
    let live = true
    void client.sendRequest('session.tabs.listAll', null).then(
      (response) => {
        if (!live) {
          return
        }
        const parsed = response.ok
          ? inventorySchema.safeParse((response as { result: unknown }).result)
          : null
        if (!parsed?.success) {
          // Older hosts: rows keep the grouped terminal count.
          setTabs(null)
          return
        }
        const byWorktree = new Map<string, WorkspaceTerminalTab[]>()
        for (const snapshot of parsed.data.snapshots) {
          byWorktree.set(snapshot.worktree, plainTerminals(snapshot.tabs))
        }
        setTabs(byWorktree)
      },
      () => undefined
    )
    return () => {
      live = false
    }
  }, [client, connState, refreshKey])
  return tabs
}
