import { useEffect, useMemo, useState } from 'react'
import * as z from 'zod'
import { makePaneKey, parsePaneKey } from '../../../../src/shared/workspace-layout/stable-pane-id'
import { chatPaneKey } from '../../../../src/shared/agent-session/view/chat-pane-address'
import { salvagingArray } from '../../../../src/shared/validation/zod-salvage'
import { resolveMobileTerminalTabAgentId } from '../../session/tabs/mobile-terminal-tab-agent'
import type { ConnectionState } from '../../transport/connection/connection-state'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'

export type WorkspaceTerminalTab = {
  paneKey: string
  title: string
  /** The agent CLI it launched or reports, for its logo. */
  agentType?: string
}

/** A workspace's terminals that no live agent row already lists. */
export function unlistedTerminalTabs(
  item: { agents?: readonly { paneKey: string }[] },
  tabs: readonly WorkspaceTerminalTab[]
): WorkspaceTerminalTab[] {
  const agentPanes = new Set((item.agents ?? []).map((agent) => agent.paneKey))
  return tabs.filter((tab) => !agentPanes.has(tab.paneKey))
}

/** Terminals per worktree id; null on a host without `session.tabs.listAll`. */
export type WorkspaceTerminalTabs = ReadonlyMap<string, readonly WorkspaceTerminalTab[]> | null

const tabSchema = z.looseObject({
  type: z.string(),
  id: z.string(),
  title: z.string().catch(''),
  customTitle: z.string().nullish().catch(null),
  parentTabId: z.string().optional().catch(undefined),
  leafId: z.string().optional().catch(undefined),
  agentStatus: z
    .looseObject({
      agentType: z.string().nullish(),
      state: z.string().optional(),
      providerSession: z
        .looseObject({ id: z.string(), transcriptPath: z.string().optional().catch(undefined) })
        .nullish()
        .catch(null)
    })
    .nullish()
    .catch(null),
  launchAgent: z.string().nullish().catch(null),
  sessionId: z.string().optional().catch(undefined)
})

const inventorySchema = z.looseObject({
  snapshots: salvagingArray(
    z.looseObject({ worktree: z.string(), tabs: salvagingArray(tabSchema) })
  )
})

// makePaneKey throws on a leaf id that is not a UUID; one odd tab must not drop the whole list.
function paneKeyOf(tab: { id: string; parentTabId?: string; leafId?: string }): string | null {
  try {
    return tab.leafId ? makePaneKey(tab.parentTabId ?? tab.id, tab.leafId) : null
  } catch {
    return null
  }
}

function terminalTabsOf(tabs: readonly z.infer<typeof tabSchema>[]): WorkspaceTerminalTab[] {
  return tabs.flatMap((tab) => {
    const paneKey = tab.type === 'terminal' ? paneKeyOf(tab) : null
    if (!paneKey) {
      return []
    }
    const agentType = resolveMobileTerminalTabAgentId({
      title: tab.title,
      customTitle: tab.customTitle,
      agentStatus: tab.agentStatus as never,
      launchAgent: tab.launchAgent as never
    })
    return [
      {
        paneKey,
        title: tab.customTitle?.trim() || tab.title.trim(),
        ...(agentType ? { agentType } : {})
      }
    ]
  })
}

// Which tab shows each pane, from the last read: a chat's pane key names its conversation, not its tab.
const tabIdByPane = new Map<string, string>()

/** A terminal agent's own session, as its tab last reported it. */
export type PaneProviderSession = { agent: string; id: string; transcriptPath?: string }
const providerByPane = new Map<string, PaneProviderSession>()

export function paneProviderSession(paneKey: string): PaneProviderSession | undefined {
  return providerByPane.get(paneKey)
}

function rememberTabs(tabs: readonly z.infer<typeof tabSchema>[]): void {
  for (const tab of tabs) {
    const paneKey = tab.type === 'terminal' ? paneKeyOf(tab) : null
    const provider = tab.agentStatus?.providerSession
    if (paneKey && provider && tab.agentStatus?.agentType) {
      providerByPane.set(paneKey, {
        agent: tab.agentStatus.agentType,
        id: provider.id,
        ...(provider.transcriptPath ? { transcriptPath: provider.transcriptPath } : {})
      })
    }
    if (paneKey) {
      tabIdByPane.set(paneKey, tab.parentTabId ?? tab.id)
    } else if (tab.sessionId) {
      tabIdByPane.set(chatPaneKey(tab.sessionId), tab.id)
    }
  }
}

/** The tab to close for a session line's pane. */
export function workspaceTabIdForPane(paneKey: string): string | null {
  return tabIdByPane.get(paneKey) ?? parsePaneKey(paneKey)?.tabId ?? null
}

/** Each workspace's open terminals by title, reread whenever the host's terminal counts move. */
export function useWorkspaceTerminalTabs({
  client,
  connState,
  worktrees,
  reloadNonce = 0
}: {
  client: RpcClient | null
  connState: ConnectionState
  worktrees: readonly { worktreeId: string; liveTerminalCount: number }[]
  /** Bumped by the list's Refresh. */
  reloadNonce?: number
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
    void client.sendRequest('session.tabs.listAll').then(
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
          rememberTabs(snapshot.tabs)
          byWorktree.set(snapshot.worktree, terminalTabsOf(snapshot.tabs))
        }
        setTabs(byWorktree)
      },
      () => undefined
    )
    return () => {
      live = false
    }
  }, [client, connState, refreshKey, reloadNonce])
  return tabs
}
