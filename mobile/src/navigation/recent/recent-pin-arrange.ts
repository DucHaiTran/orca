import { recentPinKey } from './recent-pins'
import { isRecentItemPinned, recentItemEntries } from './recent-session-merge'
import type { RecentItem } from './RecentScreenRow'
import { recentRepoOf, type RecentGroup } from './recent-repos'
import { repoMarker, type RecentScreen } from './recent-screen-rows'

type Item = Pick<RecentItem, 'entry' | 'recorded' | 'merged'>

/** A pinned row, or a pinned repo with the rows filed under it. */
export type PinnedRecent<T> = { key: string; item: T; repo: RecentGroup<T> | null }

const isBot = (entry: RecentScreen) => entry.kind === 'bot' || entry.kind === 'group'

function repoKey(entry: RecentScreen): string | null {
  const repo = isBot(entry) ? null : (entry.repo ?? recentRepoOf(entry.hostId, entry.targetId))
  return repo ? `${entry.hostId}\0${repo.toLowerCase()}` : null
}

/** Pins in the order they were pinned, and the rows left for the lists below, so none shows twice. */
export function arrangeRecentPins<T extends Item>(
  items: readonly T[],
  pins: readonly RecentScreen[]
): { pinned: PinnedRecent<T | Item>[]; rest: T[] } {
  if (pins.length === 0) {
    return { pinned: [], rest: [...items] }
  }
  const byKey = new Map(
    items.flatMap((item) =>
      recentItemEntries(item).map((entry): [string, T] => [recentPinKey(entry), item])
    )
  )
  const pinKeys = new Set(pins.map(recentPinKey))
  const pinnedRepos = new Set(pins.filter((pin) => pin.kind === 'repo').map(repoKey))
  const unpinned = items.filter((item) => !isRecentItemPinned(item, pinKeys))
  // Two pins of one session show as its one row.
  const shown = new Set<Item>()
  return {
    pinned: pins.flatMap((pin) => {
      const key = recentPinKey(pin)
      const item: T | Item = byKey.get(key) ?? { entry: pin, recorded: false }
      if (shown.has(item)) {
        return []
      }
      shown.add(item)
      const repo = pin.kind === 'repo' ? repoKey(pin) : null
      return {
        key,
        item,
        repo: repo
          ? {
              key: `pin\0${key}`,
              kind: 'repo' as const,
              label: pin.repo ?? pin.title,
              // The marker stays among them: it names the checkout its menu opens.
              items: [item, ...unpinned.filter((other) => repoKey(other.entry) === repo)]
            }
          : null
      }
    }),
    rest: unpinned.filter((item) => !pinnedRepos.has(repoKey(item.entry)))
  }
}

/** The repo itself on each computer a header stands for, to pin. */
export function recentRepoEntries(group: RecentGroup<Item>): RecentScreen[] {
  const byHost = new Map<string, RecentScreen>()
  for (const { entry } of group.items) {
    const known = byHost.get(entry.hostId)
    if (!known || (known.kind !== 'repo' && entry.kind === 'repo')) {
      byHost.set(entry.hostId, entry)
    }
  }
  return [...byHost.values()].map((entry) =>
    entry.kind === 'repo' ? entry : repoMarker({ ...entry, repo: group.label })
  )
}
