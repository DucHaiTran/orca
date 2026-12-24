import { useSyncExternalStore } from 'react'
import { useQueryClient, type Query, type QueryClient } from '@tanstack/react-query'
import type { RuntimeWorktreeAgentRow } from '../../../../src/shared/worktree/catalog/runtime-worktree-contracts'
import {
  homeWorktreeCountsKey,
  hostWorktreeCatalogKey
} from '../../host-screen/catalog/host-list-queries'
import type { WorktreeCatalogSnapshot } from '../../worktree/catalog/worktree-catalog-snapshot-client'
import { agentDotState, type AgentDotState } from '../../worktree/agent-lineage/agent-row-display'
import type { RecentScreen } from './recent-screens'

// A list nobody keeps reading says what an agent was doing, not what it is doing.
const KEPT_READ_MS = 60_000

let revision = 0

/**
 * Redraws Recent as Home or a computer's page reads its list again. It only looks at what those
 * screens read for themselves and never asks a computer for anything.
 */
export function useRecentAgentReads(visible: boolean): QueryClient {
  const queryClient = useQueryClient()
  useSyncExternalStore(
    (listener) =>
      visible
        ? queryClient.getQueryCache().subscribe((event) => {
            if (
              event.type === 'updated' &&
              event.action.type === 'success' &&
              isListQuery(event.query)
            ) {
              revision += 1
              listener()
            }
          })
        : () => {},
    () => revision,
    () => revision
  )
  return queryClient
}

const LIST_FAMILIES: ReadonlySet<unknown> = new Set(
  [homeWorktreeCountsKey(''), hostWorktreeCatalogKey('')].map((key) => key[2])
)

function isListQuery(query: Query): boolean {
  return LIST_FAMILIES.has(query.queryKey[2])
}

type ListRead = { catalog?: WorktreeCatalogSnapshot } & Partial<WorktreeCatalogSnapshot>

/** The agent a Recent row shows a status for, from a list read that is current; undefined otherwise. */
export function recentRowAgent(
  queryClient: QueryClient,
  entry: RecentScreen,
  nowMs: number
): RuntimeWorktreeAgentRow | undefined {
  if (!entry.targetId || entry.executionHost || (entry.kind !== 'bot' && !entry.paneKey)) {
    return undefined
  }
  const agents = (listedAgents(queryClient, entry) ?? []).filter(
    (agent) => agent.parentPaneKey === null
  )
  if (entry.paneKey) {
    return agents.find((agent) => agent.paneKey === entry.paneKey)
  }
  // A bot's home holds several chats; its row shows the one that matters most, as its list does.
  return [...agents].sort(
    (a, b) =>
      rowRank(agentDotState(a, nowMs)) - rowRank(agentDotState(b, nowMs)) ||
      b.updatedAt - a.updatedAt
  )[0]
}

/** An agent a current list read no longer has in its workspace: it closed since this phone opened it. */
export function recentAgentClosed(queryClient: QueryClient, entry: RecentScreen): boolean {
  if (entry.kind !== 'agent' || !entry.paneKey || entry.executionHost) {
    return false
  }
  const agents = listedAgents(queryClient, entry)
  return agents !== undefined && !agents.some((agent) => agent.paneKey === entry.paneKey)
}

/** The agents of the entry's workspace in the newest current read; undefined where none lists it. */
function listedAgents(
  queryClient: QueryClient,
  entry: RecentScreen
): readonly RuntimeWorktreeAgentRow[] | undefined {
  const newest = [homeWorktreeCountsKey(entry.hostId), hostWorktreeCatalogKey(entry.hostId)]
    .flatMap((queryKey) => queryClient.getQueryCache().find({ queryKey, exact: true }) ?? [])
    .filter(
      (query) =>
        query.state.data !== undefined &&
        (query.isActive() || Date.now() - query.state.dataUpdatedAt < KEPT_READ_MS)
    )
    .sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt)[0]
  const read = newest?.state.data as ListRead | undefined
  const rows = read?.catalog?.worktrees ?? read?.worktrees ?? []
  return rows.find((row) => row.worktreeId === entry.targetId)?.agents
}

/** The state among a fold's rows worth showing on it: waiting on you, else running; undefined when all rest. */
export function busiestAgentState(
  agents: readonly (RuntimeWorktreeAgentRow | undefined)[],
  nowMs: number
): AgentDotState | undefined {
  return agents
    .flatMap((agent) => (agent ? [agentDotState(agent, nowMs)] : []))
    .filter((state) => rowRank(state) < 2)
    .sort((a, b) => rowRank(a) - rowRank(b))[0]
}

/** Waiting on you first, then working, then whatever changed last. */
function rowRank(state: AgentDotState): number {
  if (state === 'permission' || state === 'waiting' || state === 'blocked') {
    return 0
  }
  return state === 'working' || state === 'monitoring' ? 1 : 2
}
