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

/** A repo's root checkout on one computer, where its Git Graph opens on the main branch. */
export type RecentRepoRoot = { worktreeId: string; path?: string }

/** A worktree as the host's list reads it, for the repo roots and bot owners Recent keeps. */
export type RecentRepoRow = {
  worktreeId: string
  repo?: string | null
  path?: string | null
  isMainWorktree?: boolean
  botHome?: unknown
  /** The bot's name, on its home. */
  bot?: string | null
  botOwner?: { botId?: string; released?: true } | null
}

const rootsByHost = new Map<string, ReadonlyMap<string, RecentRepoRoot>>()
const botOwnersByHost = new Map<string, ReadonlyMap<string, string>>()
const botHomesByHost = new Map<string, ReadonlyMap<string, string>>()

/** Each repo's main checkout, else its first listed worktree; and which bot owns each worktree. */
export function publishRecentRepoRows(
  hostId: string,
  rows: readonly RecentRepoRow[],
  repoOf: (row: RecentRepoRow) => string | null | undefined = (row) => row.repo
): void {
  const roots = new Map<string, RecentRepoRoot>()
  const owners = new Map<string, string>()
  const homes = new Map<string, string>()
  for (const row of rows) {
    if (row.botOwner?.botId && !row.botOwner.released) {
      owners.set(row.worktreeId, row.botOwner.botId)
    }
    if (row.botHome && row.bot) {
      homes.set(row.worktreeId, row.bot)
    }
    const repo = row.botHome ? null : repoOf(row)
    if (!repo) {
      continue
    }
    const key = repo.toLowerCase()
    if (row.isMainWorktree || !roots.has(key)) {
      roots.set(key, { worktreeId: row.worktreeId, ...(row.path ? { path: row.path } : {}) })
    }
  }
  rootsByHost.set(hostId, roots)
  botOwnersByHost.set(hostId, owners)
  botHomesByHost.set(hostId, homes)
}

export function recentRepoRoot(hostId: string, repo: string): RecentRepoRoot | undefined {
  return rootsByHost.get(hostId)?.get(repo.toLowerCase())
}

export function hasRecentRepoRoots(hostId: string): boolean {
  return rootsByHost.has(hostId)
}

/** The bot that owns a worktree, once the host's list said so. */
export function recentBotOwnerOf(hostId: string, worktreeId: string): string | undefined {
  return botOwnersByHost.get(hostId)?.get(worktreeId)
}

/** The name of the bot whose home a worktree is, once the host's list said so. */
export function recentBotHomeName(hostId: string, worktreeId: string): string | undefined {
  return botHomesByHost.get(hostId)?.get(worktreeId)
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
