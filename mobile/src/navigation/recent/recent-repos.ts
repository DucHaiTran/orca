import type { RecentScreen } from './recent-screens'

// Each workspace's repo name as the host's workspace list last showed it, by host then worktree id.
const reposByHost = new Map<string, ReadonlyMap<string, string>>()

/** The workspace list hands over its rows' repos, so Recent can file what opens from them. */
export function publishRecentRepos(hostId: string, repos: ReadonlyMap<string, string>): void {
  reposByHost.set(hostId, repos)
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

/** Rows by repo, each group newest first and the groups ordered by their newest row. */
export function groupRecentItems<T extends { entry: RecentScreen }>(
  items: readonly T[]
): RecentGroup<T>[] {
  const groups = new Map<string, RecentGroup<T>>()
  for (const item of [...items].sort((a, b) => b.entry.at - a.entry.at)) {
    const { key, kind, label } = groupOf(item.entry)
    let group = groups.get(key)
    if (!group) {
      group = { key, kind, label, items: [] }
      groups.set(key, group)
    }
    group.items.push(item)
  }
  return [...groups.values()]
}
