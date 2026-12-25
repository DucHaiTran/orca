import { useSyncExternalStore } from 'react'
import { useQueryClient, type Query, type QueryClient } from '@tanstack/react-query'
import type { RuntimeWorktreeAgentRow } from '../../../../src/shared/worktree/catalog/runtime-worktree-contracts'
import { subscribeHostBots } from '../../bots/host-bot-store'
import {
  homeWorktreeCountsKey,
  hostWorktreeCatalogKey
} from '../../host-screen/catalog/host-list-queries'
import type { WorktreeCatalogSnapshot } from '../../worktree/catalog/worktree-catalog-snapshot-client'
import { agentDotState, type AgentDotState } from '../../worktree/agent-lineage/agent-row-display'
import { isFloatingWorkspaceWorktreeId } from '../../session/floating-workspace'
import { useRelayedStatuses } from './recent-relayed-status'
import {
  readRecentSessionState,
  subscribeHostPanes,
  type RecentPane,
  type RecentSessionState
} from './recent-open-panes'
import type { RecentScreen } from './recent-screen-rows'

// A list nobody keeps reading says what an agent was doing, not what it is doing.
const KEPT_READ_MS = 60_000

let revision = 0

/**
 * What the rows' status is looked up in, new at each read: React Compiler keeps a lookup's last
 * answer for as long as what it was given is the same object.
 */
export type RecentReads = { queryClient: QueryClient; revision: number; relayed: object }

/** Redraws Recent as a computer's list or bots are read again, by RecentHostReads or the screen below, or the app relays more. */
export function useRecentAgentReads(visible: boolean): RecentReads {
  const queryClient = useQueryClient()
  const relayed = useRelayedStatuses()
  const read = useSyncExternalStore(
    (listener) =>
      visible
        ? subscribeReads(queryClient, () => {
            revision += 1
            listener()
          })
        : () => {},
    () => revision,
    () => revision
  )
  return { queryClient, revision: read, relayed }
}

function subscribeReads(queryClient: QueryClient, onRead: () => void): () => void {
  const stopLists = queryClient.getQueryCache().subscribe((event) => {
    if (event.type === 'updated' && event.action.type === 'success' && isListQuery(event.query)) {
      onRead()
    }
  })
  const stopBots = subscribeHostBots(onRead)
  const stopPanes = subscribeHostPanes(onRead)
  return () => {
    stopLists()
    stopBots()
    stopPanes()
  }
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
  reads: RecentReads,
  entry: RecentScreen,
  nowMs: number
): RuntimeWorktreeAgentRow | undefined {
  if (!entry.targetId || entry.executionHost || (entry.kind !== 'bot' && !entry.paneKey)) {
    return undefined
  }
  const agents = (listedAgents(reads, entry) ?? []).filter((agent) => agent.parentPaneKey === null)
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

/** When the row's newest turn began, a bot's across its chats; 0 while no current read lists it. */
export function recentRowTurn(reads: RecentReads, entry: RecentScreen): number {
  if (entry.executionHost || (entry.kind !== 'bot' && !entry.paneKey)) {
    return 0
  }
  return (listedAgents(reads, entry) ?? [])
    .filter((agent) => entry.kind === 'bot' || agent.paneKey === entry.paneKey)
    .reduce((newest, agent) => Math.max(newest, agent.stateStartedAt), 0)
}

/** Whether the row's session is open, closed or only a terminal its agent left, where its computer proves it. */
export function ownRecentSessionState(
  reads: RecentReads,
  entry: RecentScreen,
  nowMs: number
): RecentSessionState | undefined {
  const rows = listedRows(reads, entry.hostId)
  const row = rows?.find((each) => each.worktreeId === entry.targetId)
  return readRecentSessionState(
    entry,
    {
      agentListed: rows && Boolean(row?.agents?.some((agent) => agent.paneKey === entry.paneKey)),
      // A workspace its computer no longer has holds no terminal.
      liveTerminals: rows && (row?.liveTerminalCount ?? 0)
    },
    nowMs
  )
}

/** A row's session where its agent runs now, named after that workspace. */
export function recentEntryAt(
  reads: RecentReads,
  entry: RecentScreen,
  { targetId, paneKey }: RecentPane
): RecentScreen {
  if (targetId === entry.targetId) {
    return { ...entry, paneKey }
  }
  const { subtitle: _subtitle, path: _path, repo: _repo, botOwnerId: _owner, ...kept } = entry
  const row = listedRows(reads, entry.hostId)?.find((each) => each.worktreeId === targetId)
  const name = row?.displayName || row?.repo
  return {
    ...kept,
    targetId,
    paneKey,
    ...(name ? { subtitle: name } : {}),
    ...(row?.path ? { path: row.path } : {})
  }
}

/** The agents of the entry's workspace in the newest current read; undefined where none lists it. */
function listedAgents(
  reads: RecentReads,
  entry: RecentScreen
): readonly RuntimeWorktreeAgentRow[] | undefined {
  return listedRows(reads, entry.hostId)?.find((row) => row.worktreeId === entry.targetId)?.agents
}

/** A bot whose home its computer lists with no agent at work in it. */
export function recentBotResting(reads: RecentReads, entry: RecentScreen): boolean {
  return (
    entry.kind === 'bot' &&
    !entry.executionHost &&
    listedRows(reads, entry.hostId)?.some((row) => row.worktreeId === entry.targetId) === true
  )
}

/** A pinned row whose workspace or repo its computer no longer lists at all. */
export function recentTargetGone(reads: RecentReads, entry: RecentScreen): boolean {
  // A room, a server's workspace and the floating terminal are not in this list to begin with.
  if (
    entry.kind === 'group' ||
    entry.executionHost ||
    !entry.targetId ||
    isFloatingWorkspaceWorktreeId(entry.targetId)
  ) {
    return false
  }
  const rows = listedRows(reads, entry.hostId)
  const repo = entry.kind === 'repo' ? entry.repo?.toLowerCase() : undefined
  return (
    rows !== undefined &&
    !rows.some(
      (row) => row.worktreeId === entry.targetId || (repo && row.repo?.toLowerCase() === repo)
    )
  )
}

/** A computer's workspaces in the newest current read; undefined where there is none. */
function listedRows(
  reads: RecentReads,
  hostId: string
): WorktreeCatalogSnapshot['worktrees'] | undefined {
  const newest = [homeWorktreeCountsKey(hostId), hostWorktreeCatalogKey(hostId)]
    .flatMap((queryKey) => reads.queryClient.getQueryCache().find({ queryKey, exact: true }) ?? [])
    .filter(
      (query) =>
        query.state.data !== undefined && Date.now() - query.state.dataUpdatedAt < KEPT_READ_MS
    )
    .sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt)[0]
  const read = newest?.state.data as ListRead | undefined
  return read?.catalog?.worktrees ?? read?.worktrees
}

/** The state among a fold's rows worth showing on it: waiting on you, else running; undefined when all rest. */
export function busiestAgentState(
  states: readonly (AgentDotState | undefined)[]
): AgentDotState | undefined {
  return states
    .flatMap((state) => state ?? [])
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
