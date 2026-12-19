import type { RecentScreen } from './recent-screens'

// Each workspace's repo name as the host's workspace list last showed it, by host then worktree id.
const reposByHost = new Map<string, ReadonlyMap<string, string>>()

/** The workspace list hands over its rows' repos, so Recent can file what opens from them. */
export function publishRecentRepos(hostId: string, repos: ReadonlyMap<string, string>): void {
  reposByHost.set(hostId, repos)
}

export function hasRecentRepos(hostId: string): boolean {
  return reposByHost.has(hostId)
}

export function recentRepoOf(hostId: string, worktreeId: string): string | undefined {
  return reposByHost.get(hostId)?.get(worktreeId)
}

/** Where a row files in the grouped list: its repo, the bots, or the rest. */
export type RecentGroupKind = 'repo' | 'bots' | 'other'

export type RecentGroup<T> = {
  key: string
  kind: RecentGroupKind
  /** The repo's name; empty for the bots and the rest, which take a translated label. */
  label: string
  items: T[]
}

function groupOf(entry: RecentScreen): { key: string; kind: RecentGroupKind; label: string } {
  if (entry.kind === 'bot' || entry.kind === 'group') {
    return { key: '\0bots', kind: 'bots', label: '' }
  }
  const repo = entry.repo ?? recentRepoOf(entry.hostId, entry.targetId)
  return repo
    ? { key: `repo\0${repo.toLowerCase()}`, kind: 'repo', label: repo }
    : { key: '\0other', kind: 'other', label: '' }
}

export type RecentComputer<T> = { hostId: string; groups: RecentGroup<T>[] }

const KIND_ORDER: Record<RecentGroupKind, number> = { bots: 0, repo: 1, other: 2 }

/**
 * Rows by computer, then the computer's bots, its repos and the rest; computers and repos are ordered by
 * their newest row, and each group lists newest first.
 */
export function groupRecentItems<T extends { entry: RecentScreen }>(
  items: readonly T[]
): RecentComputer<T>[] {
  const computers = new Map<string, Map<string, RecentGroup<T>>>()
  for (const item of [...items].sort((a, b) => b.entry.at - a.entry.at)) {
    const { key, kind, label } = groupOf(item.entry)
    let groups = computers.get(item.entry.hostId)
    if (!groups) {
      groups = new Map()
      computers.set(item.entry.hostId, groups)
    }
    let group = groups.get(key)
    if (!group) {
      group = { key, kind, label, items: [] }
      groups.set(key, group)
    }
    group.items.push(item)
  }
  return [...computers].map(([hostId, groups]) => ({
    hostId,
    // A stable sort keeps the newest-first order within each kind.
    groups: [...groups.values()].sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind])
  }))
}

/** Every computer's bot chats and rooms, newest first, then the rest, newest first. */
export function splitRecentBots<T extends { entry: RecentScreen }>(
  items: readonly T[]
): { bots: T[]; rest: T[] } {
  const sorted = [...items].sort((a, b) => b.entry.at - a.entry.at)
  const isBot = (item: T) => item.entry.kind === 'bot' || item.entry.kind === 'group'
  return { bots: sorted.filter(isBot), rest: sorted.filter((item) => !isBot(item)) }
}
