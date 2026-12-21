import type { SessionMenuTarget } from '../../session/menu/use-session-menu-actions'
import type { RecentItem } from './RecentScreenRow'

/** A session line's menu target: agents and terminals with a pane, open or not. */
export function sessionTargetOf(item: RecentItem): SessionMenuTarget | undefined {
  const { entry, live } = item
  if ((entry.kind !== 'agent' && entry.kind !== 'terminal') || !entry.paneKey) {
    return undefined
  }
  const botOwnerId = live?.botOwnerId ?? entry.botOwnerId
  return {
    hostId: entry.hostId,
    worktreeId: entry.targetId,
    paneKey: entry.paneKey,
    title: entry.title,
    kind: entry.kind,
    agentType: live?.agent?.agentType ?? entry.agentType ?? null,
    ...(botOwnerId ? { botOwnerId } : {}),
    // A row this phone opened may have closed since; Close then says so.
    open: true
  }
}
