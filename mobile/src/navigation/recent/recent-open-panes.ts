import { chatPaneKey } from '../../../../src/shared/agent-session/view/chat-pane-address'
import { makePaneKey } from '../../../../src/shared/workspace-layout/stable-pane-id'
import { paneProviderSession, type OpenTabsRead } from '../../session-sizes/pane-provider-sessions'
import { sizeKeyOf, storedSizeOf } from '../../session-sizes/session-size-store'
import { sessionSizeTarget } from '../../session-sizes/size-targets'
import type { RecentScreen } from './recent-screen-rows'

/** `ended`: its terminal is still open, but the agent in it has left. */
export type RecentSessionState = 'open' | 'closed' | 'ended'

/** A session's pane and the workspace that shows it. */
export type RecentPane = Pick<OpenPane, 'targetId' | 'paneKey'>

type Fields = Record<string, unknown> | null | undefined

const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value ? value : undefined

/** A pane its computer has open in a tab. */
export type OpenPane = {
  paneKey: string
  targetId: string
  /** The session its agent reported. */
  sessionId?: string
  /** An agent is there that has not named its session. */
  agentUnnamed?: true
  /** No agent runs in it: it left, or it is a plain terminal. */
  agentLeft?: true
  activeAt: number
}

export type OpenPanesRead = {
  /** When it was asked for. */
  at: number
  panes: readonly OpenPane[]
  /** The workspaces it told the tabs of. */
  workspaces: ReadonlySet<string>
}

function openPaneOf(tab: NonNullable<Fields>, targetId: string): OpenPane | null {
  const status = tab.agentStatus as Fields
  const chatId = tab.type === 'agent-session' ? text(tab.sessionId) : undefined
  const activeAt = typeof status?.updatedAt === 'number' ? status.updatedAt : 0
  if (chatId) {
    return { paneKey: chatPaneKey(chatId), targetId, activeAt }
  }
  const [tabId, leafId] = [text(tab.parentTabId) ?? text(tab.id), text(tab.leafId)]
  if (!tabId || !leafId) {
    return null
  }
  const provider = status?.providerSession as Fields
  const agent = text(status?.agentType)
  const sessionId = agent && text(provider?.id)
  // `launchAttested` is no proof: an agent typed by hand, or resumed from the phone, has none either.
  const agentLeft =
    status?.resumeRetired === true || (tab.status === 'ready' && !agent && !text(tab.launchAgent))
  try {
    return {
      paneKey: makePaneKey(tabId, leafId),
      targetId,
      ...(sessionId ? { sessionId } : agent ? { agentUnnamed: true as const } : {}),
      ...(agentLeft ? { agentLeft: true as const } : {}),
      activeAt
    }
  } catch {
    // A leaf id that is not a UUID names no pane.
    return null
  }
}

/** A computer's open panes; null where it did not say. */
export function parseOpenPanes({ at, result }: OpenTabsRead): OpenPanesRead | null {
  const snapshots = (result as Fields)?.snapshots
  if (!Array.isArray(snapshots)) {
    return null
  }
  const workspaces = new Set<string>()
  const panes = (snapshots as Fields[]).flatMap((snapshot) => {
    const targetId = text(snapshot?.worktree)
    if (!targetId || !Array.isArray(snapshot?.tabs)) {
      return []
    }
    workspaces.add(targetId)
    return (snapshot.tabs as Fields[]).flatMap((tab) => (tab && openPaneOf(tab, targetId)) ?? [])
  })
  return { at, panes, workspaces }
}

// Read more often than this while Recent is open; past it, a missing pane proves nothing.
const FRESH_MS = 60_000

const byHost = new Map<string, OpenPanesRead>()
const listeners = new Set<() => void>()

/** What a computer has open, or null once it can't be asked. */
export function noteHostPanes(hostId: string, read: OpenPanesRead | null): void {
  if (read ? byHost.get(hostId) === read : !byHost.has(hostId)) {
    return
  }
  if (read) {
    byHost.set(hostId, read)
  } else {
    byHost.delete(hostId)
  }
  for (const listener of listeners) {
    listener()
  }
}

export function subscribeHostPanes(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const isSessionEntry = (entry: RecentScreen): boolean =>
  (entry.kind === 'agent' || entry.kind === 'terminal') && Boolean(entry.paneKey)

function freshPanes(entry: RecentScreen, nowMs: number): OpenPanesRead | undefined {
  const read = entry.executionHost ? undefined : byHost.get(entry.hostId)
  return read && nowMs - read.at < FRESH_MS ? read : undefined
}

/** The agent's own session id, so rows are told apart by conversation and never by name. */
export function recentSessionId(entry: RecentScreen, nowMs: number): string | undefined {
  const target = isSessionEntry(entry)
    ? sessionSizeTarget(entry.hostId, entry.paneKey, entry.executionHost)
    : null
  if (!target || target.kind !== 'session') {
    return undefined
  }
  const pane = freshPanes(entry, nowMs)?.panes.find((each) => each.paneKey === target.paneKey)
  if (pane?.sessionId || pane?.agentUnnamed) {
    return pane.sessionId
  }
  return paneProviderSession(target.paneKey)?.id ?? storedSizeOf(sizeKeyOf(target))?.sessionId
}

/** Where a session's agent runs now; of several, the one active last. */
export function runningSessionPane(
  entry: RecentScreen,
  sessionId: string | undefined,
  nowMs: number
): RecentPane | undefined {
  const open = sessionId
    ? freshPanes(entry, nowMs)?.panes.filter(
        (pane) => pane.sessionId === sessionId && !pane.agentLeft
      )
    : undefined
  return open?.sort((a, b) => b.activeAt - a.activeAt)[0]
}

/**
 * What a computer's own lists prove about a session; undefined where they prove nothing: a server's
 * session, a read that is old or older than the row, or a workspace whose tabs were not told.
 */
export function readRecentSessionState(
  entry: RecentScreen,
  workspace: {
    /** The agent list names its pane; undefined while no current list is known. */
    agentListed: boolean | undefined
    liveTerminals: number | undefined
  },
  nowMs: number
): RecentSessionState | undefined {
  const read = isSessionEntry(entry) ? freshPanes(entry, nowMs) : undefined
  if (!read) {
    return undefined
  }
  const pane = read.panes.find((each) => each.paneKey === entry.paneKey)
  if (pane) {
    return entry.kind === 'agent' && pane.agentLeft && !workspace.agentListed ? 'ended' : 'open'
  }
  if (workspace.agentListed) {
    return 'open'
  }
  const told = read.workspaces.has(entry.targetId) || workspace.liveTerminals === 0
  return workspace.agentListed === false && told && read.at > entry.at ? 'closed' : undefined
}
