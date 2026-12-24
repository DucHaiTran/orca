import { chatPaneKeySessionId } from '../../../../src/shared/agent-session/view/chat-pane-address'
import type { SessionMenuTarget } from '../../session/menu/use-session-menu-actions'
import { knowsRecentLiveSessions } from './recent-live-sessions'
import { recentBotHomeName, recentBotOwnerOf } from './recent-repos'
import type { RecentItem } from './RecentScreenRow'

/** A session line's menu target: agents and terminals with a pane, open or not. */
export function sessionTargetOf(item: RecentItem): SessionMenuTarget | undefined {
  const { entry, live } = item
  if ((entry.kind !== 'agent' && entry.kind !== 'terminal') || !entry.paneKey) {
    return undefined
  }
  const botOwnerId =
    live?.botOwnerId ?? entry.botOwnerId ?? recentBotOwnerOf(entry.hostId, entry.targetId)
  return {
    hostId: entry.hostId,
    worktreeId: entry.targetId,
    paneKey: entry.paneKey,
    title: entry.title,
    kind: entry.kind,
    agentType: live?.agent?.agentType ?? entry.agentType ?? null,
    ...(botOwnerId ? { botOwnerId } : {}),
    // A row this phone opened may have closed since; Close then says so.
    open: true,
    botChat:
      recentBotHomeName(entry.hostId, entry.targetId) !== undefined &&
      chatPaneKeySessionId(entry.paneKey) !== null
  }
}

/** Not known to have closed: listed open now, or on a computer whose open sessions were never read here. */
export function recentSessionMayBeOpen(item: RecentItem, closedInList: boolean): boolean {
  const { entry, live } = item
  return (
    live !== undefined ||
    (!closedInList && (Boolean(entry.executionHost) || !knowsRecentLiveSessions(entry.hostId)))
  )
}
