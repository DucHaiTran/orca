import { isSessionEntry, type RecentPane, type RecentSessionState } from './recent-open-panes'
import { recentPinKey } from './recent-pins'
import type { RecentItem } from './RecentScreenRow'
import type { RecentScreen } from './recent-screen-rows'

export type RecentSessionFacts = {
  /** The agent's own session id; absent where the computer never said. */
  sessionId?: string
  state?: RecentSessionState
  /** Where its agent runs now, this row's pane or another. */
  runsAt?: RecentPane
}

/** Every row a shown one stands for, itself included. */
export const recentItemEntries = (
  item: Pick<RecentItem, 'entry' | 'merged'>
): readonly RecentScreen[] => item.merged?.map(({ entry }) => entry) ?? [item.entry]

export const isRecentItemPinned = (item: RecentItem, pinKeys: ReadonlySet<string>): boolean =>
  recentItemEntries(item).some((entry) => pinKeys.has(recentPinKey(entry)))

const RANK = { open: 0, unknown: 1, ended: 2, closed: 3 } as const

/** One row per session on each computer: the tab it is open in, the rows this phone recorded and a reopened copy
 *  are the same session when the agent's own id says so, and only then. */
export function mergeRecentSessions(
  items: readonly RecentItem[],
  factsOf: (entry: RecentScreen) => RecentSessionFacts,
  /** The same row, at another pane of its computer. */
  movedTo: (entry: RecentScreen, pane: RecentPane) => RecentScreen
): RecentItem[] {
  const groups = new Map<string, RecentItem[]>()
  const facts = new Map<RecentItem, RecentSessionFacts>()
  for (const item of items) {
    const { entry } = item
    let key = recentPinKey(entry)
    if (isSessionEntry(entry)) {
      const known = factsOf(entry)
      facts.set(item, known)
      if (known.sessionId) {
        key = ['id', entry.hostId, entry.executionHost ?? '', known.sessionId].join('\0')
      }
    }
    groups.set(key, [...(groups.get(key) ?? []), item])
  }
  return [...groups.values()].map((group): RecentItem => {
    const rank = (item: RecentItem) =>
      item.entry.deleted ? 4 : RANK[facts.get(item)?.state ?? (item.live ? 'open' : 'unknown')]
    const sorted = [...group].sort((a, b) => rank(a) - rank(b) || b.entry.at - a.entry.at)
    const runsAt = group.flatMap((item) => facts.get(item)?.runsAt ?? [])[0]
    const running = runsAt && sorted.find((item) => item.entry.paneKey === runsAt.paneKey)
    const shown = running ?? sorted[0]!
    const moved = runsAt !== undefined && !running
    if (group.length === 1 && !moved) {
      return shown
    }
    return {
      entry: {
        ...(moved ? movedTo(shown.entry, runsAt) : shown.entry),
        at: Math.max(...group.map((item) => item.entry.at))
      },
      recorded: group.some((item) => item.recorded),
      ...(shown.live && !moved ? { live: shown.live } : {}),
      merged: group.map(({ entry, recorded }) => ({ entry, recorded }))
    }
  })
}
