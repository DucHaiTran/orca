import type { RecentScreen } from './recent-screens'
import {
  groupRecentByComputer,
  groupRecentByRepo,
  splitRecentBots as splitRecentBotsBy,
  type RecentComputer,
  type RecentGroup,
  type RecentRowFacts
} from '../../../../src/shared/recent/recent-grouping'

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
export type {
  RecentComputer,
  RecentGroup,
  RecentGroupKind
} from '../../../../src/shared/recent/recent-grouping'

function factsOf(item: { entry: RecentScreen }): RecentRowFacts {
  const { entry } = item
  const isBot = entry.kind === 'bot' || entry.kind === 'group'
  return {
    hostId: entry.hostId,
    at: entry.at,
    isBot,
    repo: isBot ? null : (entry.repo ?? recentRepoOf(entry.hostId, entry.targetId))
  }
}

/**
 * Rows by computer, then the computer's bots, its repos and the rest; computers and repos are ordered by
 * their newest row, and each group lists newest first.
 */
export function groupRecentItems<T extends { entry: RecentScreen }>(
  items: readonly T[]
): RecentComputer<T>[] {
  return groupRecentByComputer(items, factsOf)
}

/** Bots first's lower section: its rows under their repos. */
export function groupRecentRepos<T extends { entry: RecentScreen }>(
  items: readonly T[]
): RecentGroup<T>[] {
  return groupRecentByRepo(items, factsOf)
}

/** Every computer's bot chats and rooms, newest first, then the rest, newest first. */
export function splitRecentBots<T extends { entry: RecentScreen }>(
  items: readonly T[]
): { bots: T[]; rest: T[] } {
  return splitRecentBotsBy(items, factsOf)
}
