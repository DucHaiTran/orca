import { useEffect, useSyncExternalStore } from 'react'
import {
  persistMirrored,
  readMirroredKeyOrStore,
  subscribeMirroredKey
} from '../../storage/mirrored-storage-keys'
import { recentRepoOf } from './recent-repos'
import { refreshRecentPin } from './recent-pins'
import {
  mergeRecentScreens,
  parseRecentScreens,
  recentScreenKey,
  repoMarker,
  REPO_SCREEN_KINDS,
  type RecentScreen,
  type RecentScreenKind
} from './recent-screen-rows'

// Screens opened on this device, newest first, for the top bar's Recent list.
export const RECENT_SCREENS_STORAGE_KEY = 'orca:recentScreens'
export {
  mergeRecentScreens,
  parseRecentScreens,
  RECENT_SCREENS_LIMIT,
  recentScreenKey
} from './recent-screen-rows'
export type { RecentScreen, RecentScreenKind } from './recent-screen-rows'

const EMPTY: readonly RecentScreen[] = []

let recent: readonly RecentScreen[] = EMPTY
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

function notify(): void {
  for (const listener of listeners) {
    listener()
  }
}

function load(): Promise<void> {
  return (loading ??= readMirroredKeyOrStore(RECENT_SCREENS_STORAGE_KEY)
    .then((raw) => {
      const merged = mergeRecentScreens(recent, parseRecentScreens(raw))
      recent = merged
      notify()
    })
    .catch(() => {}))
}

// A write before the stored list is read would replace it, so every write waits for that read.
function persistRecent(): void {
  void load().then(() =>
    persistMirrored(RECENT_SCREENS_STORAGE_KEY, JSON.stringify(recent)).catch(() => {
      // Storage full or blocked: the list still holds in memory for this session.
    })
  )
}

// The page and the app write the same key; adopt the other side's list, removals included.
subscribeMirroredKey(RECENT_SCREENS_STORAGE_KEY, (raw) => {
  recent = parseRecentScreens(raw)
  notify()
})

function subscribe(listener: () => void): () => void {
  void load()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const readSnapshot = (): readonly RecentScreen[] => recent

export function recordRecentScreen(entry: Omit<RecentScreen, 'at'> & { at?: number }): void {
  if (!entry.title || !entry.hostId || !entry.targetId) {
    return
  }
  const repo = entry.repo ?? recentRepoOf(entry.hostId, entry.targetId)
  if (REPO_SCREEN_KINDS.has(entry.kind) || entry.kind === 'repo') {
    if (repo) {
      keepRecentRepo({ ...entry, repo })
    }
    return
  }
  const key = recentScreenKey(entry)
  const known = recent.find((row) => recentScreenKey(row) === key)
  // A thinner record of the same screen (the shell's, beside the page's) keeps what the fuller one knew.
  const stamped: RecentScreen = {
    ...known,
    ...entry,
    ...(repo ? { repo } : {}),
    at: entry.at ?? Date.now()
  }
  refreshRecentPin(stamped)
  const top = recent[0]
  // Re-opening what is already on top only refreshes its time; a renamed tab takes its new facts.
  if (top && recentScreenKey(top) === key && sameFacts(top, stamped)) {
    if (stamped.at - top.at < 60_000) {
      return
    }
  }
  const marker =
    stamped.repo && stamped.kind !== 'bot' && stamped.kind !== 'group'
      ? [repoMarkerFor(stamped.hostId, stamped.repo, stamped.targetId, stamped.at)]
      : []
  recent = mergeRecentScreens([stamped, ...marker], recent)
  notify()
  persistRecent()
}

function repoMarkerFor(hostId: string, repo: string, targetId: string, at: number): RecentScreen {
  const key = recentScreenKey({ kind: 'repo', hostId, targetId, repo })
  const known = recent.find((row) => recentScreenKey(row) === key)
  // The first worktree it was seen in stays its own; the menu looks the main checkout up anyway.
  return repoMarker({ hostId, targetId: known?.targetId ?? targetId, repo, path: known?.path, at })
}

/** Keeps a repo listed in Recent, e.g. once its Git Graph or Agent history was opened. */
export function keepRecentRepo(entry: {
  hostId: string
  targetId: string
  repo: string
  at?: number
}): void {
  recent = mergeRecentScreens(
    [repoMarkerFor(entry.hostId, entry.repo, entry.targetId, entry.at ?? Date.now())],
    recent
  )
  notify()
  persistRecent()
}

/** Forgets a repo and every row filed under it; a null host forgets it on every computer. */
export function removeRecentRepo(hostId: string | null, repo: string): void {
  const name = repo.toLowerCase()
  const next = recent.filter(
    (row) =>
      (hostId !== null && row.hostId !== hostId) ||
      row.kind === 'bot' ||
      row.kind === 'group' ||
      (row.repo ?? recentRepoOf(row.hostId, row.targetId))?.toLowerCase() !== name
  )
  if (next.length !== recent.length) {
    recent = next
    notify()
    persistRecent()
  }
}

function sameFacts(a: RecentScreen, b: RecentScreen): boolean {
  const facts = (row: RecentScreen) =>
    JSON.stringify(Object.entries({ ...row, at: 0 }).sort(([x], [y]) => x.localeCompare(y)))
  return facts(a) === facts(b)
}

/** Drops a workspace's rows of other kinds, e.g. a bot's tabs once its chat is known as the bot's. */
export function forgetRecentScreensOf(hostId: string, targetId: string, keep: RecentScreenKind) {
  const next = recent.filter(
    (row) => row.hostId !== hostId || row.targetId !== targetId || row.kind === keep
  )
  if (next.length !== recent.length) {
    recent = next
    notify()
    persistRecent()
  }
}

/** Names the repo of a host's rows recorded without one, once the host's list says it. */
export function fileRecentScreensUnderRepos(hostId: string): void {
  let changed = false
  const next = recent.map((row) => {
    const repo =
      row.hostId === hostId && !row.repo && row.kind !== 'bot' && row.kind !== 'group'
        ? recentRepoOf(hostId, row.targetId)
        : undefined
    if (!repo) {
      return row
    }
    changed = true
    return { ...row, repo }
  })
  if (changed) {
    recent = next
    notify()
    persistRecent()
  }
}

export function removeRecentScreen(entry: RecentScreen): void {
  const key = recentScreenKey(entry)
  recent = recent.filter((row) => recentScreenKey(row) !== key)
  notify()
  persistRecent()
}

/** Drops a session's rows, whether it was recorded as an agent or as a terminal. */
export function forgetRecentSession(
  session: Pick<RecentScreen, 'hostId' | 'targetId' | 'paneKey'>
) {
  recent = recent.filter(
    (row) =>
      row.hostId !== session.hostId ||
      row.targetId !== session.targetId ||
      row.paneKey !== session.paneKey
  )
  notify()
  persistRecent()
}

/** Puts a removed row back at its own time, so in its old place. */
export function restoreRecentScreen(entry: RecentScreen): void {
  recent = mergeRecentScreens([entry], recent)
  notify()
  persistRecent()
}

/** Forgets what this device opened; the computers' open sessions still list themselves. */
export function clearRecentScreens(): void {
  // After the stored list is read, or the read would merge it back.
  void load().then(() => {
    recent = EMPTY
    notify()
    persistRecent()
  })
}

export function useRecentScreens(): readonly RecentScreen[] {
  return useSyncExternalStore(subscribe, readSnapshot, () => EMPTY)
}

/** Notes a workspace screen in Recent once per workspace it shows. */
export function useRecordRecentWorkspaceScreen(
  kind: 'files' | 'agentHistory',
  title: string,
  hostId: string,
  worktreeId: string,
  name: string,
  executionHost: string | undefined
): void {
  useEffect(() => {
    recordRecentScreen({
      kind,
      title,
      ...(name ? { subtitle: name } : {}),
      hostId,
      targetId: worktreeId,
      ...(executionHost ? { executionHost } : {})
    })
  }, [hostId, kind, worktreeId])
}
