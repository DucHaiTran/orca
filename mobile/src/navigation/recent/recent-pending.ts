import { hostStackHostRoute, type HostStackHostRoute } from '../host-stack-navigation'
import type { RecentJump } from './RecentQuickButtons'
import type { RecentScreen } from './recent-screen-rows'

/** What Recent opens once its sheet has closed. */
export type RecentPending = RecentScreen | RecentJump | { computer: string }

export type RecentAfterClose =
  | { kind: 'home'; tab: RecentJump }
  | { kind: 'host'; href: HostStackHostRoute }
  | { kind: 'screen'; screen: RecentScreen }

export function recentAfterClose(pending: RecentPending): RecentAfterClose {
  if (typeof pending === 'string') {
    return { kind: 'home', tab: pending }
  }
  if ('computer' in pending) {
    return { kind: 'host', href: hostStackHostRoute(pending.computer) }
  }
  return { kind: 'screen', screen: pending }
}
