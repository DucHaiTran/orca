import { useMemo } from 'react'
import { RECENT_SCREENS_LIMIT, useRecentScreens } from './recent-screens'
import { useRecentLiveSessions, type RecentLiveSession } from './recent-live-sessions'
import { recentPinKey } from './recent-pins'
import type { RecentScreen } from './recent-screen-rows'
import type { RecentItem } from './RecentScreenRow'

/** What this device opened, with the hosts' open sessions merged in, newest first; pinned ones don't count to its limit. */
export function useRecentItems(pins: readonly RecentScreen[]): RecentItem[] {
  const entries = useRecentScreens()
  const live = useRecentLiveSessions()
  return useMemo(() => {
    const liveByKey = new Map(
      live.map((session) => [`${session.hostId}\0${session.targetId}\0${session.paneKey}`, session])
    )
    const used = new Set<RecentLiveSession>()
    const recorded = entries.map((entry): RecentItem => {
      const match = entry.paneKey
        ? liveByKey.get(`${entry.hostId}\0${entry.targetId}\0${entry.paneKey}`)
        : undefined
      if (match) {
        used.add(match)
      }
      return { entry, recorded: true, ...(match ? { live: match } : {}) }
    })
    const openOnly = live
      .filter((session) => !used.has(session))
      .map((session): RecentItem => ({
        entry: {
          kind: session.kind,
          title: session.title,
          subtitle: session.workspace,
          hostId: session.hostId,
          targetId: session.targetId,
          paneKey: session.paneKey,
          ...(session.path ? { path: session.path } : {}),
          ...(session.botOwnerId ? { botOwnerId: session.botOwnerId } : {}),
          at: session.at
        },
        recorded: false,
        live: session
      }))
    const pinned = new Set(pins.map(recentPinKey))
    let room = RECENT_SCREENS_LIMIT
    return [...recorded, ...openOnly]
      .sort((a, b) => b.entry.at - a.entry.at)
      .filter((item) => pinned.has(recentPinKey(item.entry)) || room-- > 0)
  }, [entries, live, pins])
}
