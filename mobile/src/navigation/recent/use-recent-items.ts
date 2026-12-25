import { useMemo, useSyncExternalStore } from 'react'
import { subscribeSizes } from '../../session-sizes/session-size-store'
import { isSessionEntry, recentSessionId } from './recent-open-panes'
import { recentSessionFacts } from './recent-row-status'
import { isRecentItemPinned, mergeRecentSessions } from './recent-session-merge'
import { recentEntryAt, type RecentReads } from './use-recent-agent-reads'
import { RECENT_SCREENS_LIMIT, useRecentScreens } from './recent-screens'
import { useRecentLiveSessions, type RecentLiveSession } from './recent-live-sessions'
import { recentPinKey } from './recent-pins'
import type { RecentScreen } from './recent-screen-rows'
import type { RecentItem } from './RecentScreenRow'

/** What this device opened, with the hosts' open sessions merged in, newest first and a session once
 *  per computer; pinned ones don't count to its limit. */
export function useRecentItems(
  pins: readonly RecentScreen[],
  reads: RecentReads,
  offlineHosts: Readonly<Record<string, unknown>>,
  nowMs: number
): RecentItem[] {
  const entries = useRecentScreens()
  const live = useRecentLiveSessions()
  // A session's id can arrive with its size, after its row is drawn.
  const readIds = () =>
    [...entries, ...pins, ...live].map((row) => recentSessionId(row, nowMs) ?? '').join('\n')
  const ids = useSyncExternalStore(subscribeSizes, readIds, readIds)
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
    const pinnedSessions = pins
      .filter(isSessionEntry)
      .map((entry): RecentItem => ({ entry, recorded: false }))
    return mergeRecentSessions(
      [...recorded, ...openOnly, ...pinnedSessions],
      (entry) => {
        const facts = recentSessionFacts(reads, entry, nowMs)
        // Unreachable, it proves nothing about what is open; the ids still tell sessions apart.
        return entry.hostId in offlineHosts
          ? { ...facts, state: undefined, runsAt: undefined }
          : facts
      },
      (entry, pane) => recentEntryAt(reads, entry, pane)
    )
      .sort((a, b) => b.entry.at - a.entry.at)
      .filter((item) => isRecentItemPinned(item, pinned) || room-- > 0)
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- `ids` stands for the session ids the facts look up.
  }, [entries, live, pins, reads, offlineHosts, nowMs, ids])
}
