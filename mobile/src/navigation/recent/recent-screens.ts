import { useEffect, useSyncExternalStore } from 'react'
import {
  RECENT_SCREENS_MORE_STORAGE_KEY,
  RECENT_SCREENS_STORAGE_KEY
} from '../../mobile-web-shell/page-storage/page-storage-keys'
import { useShellStorage } from '../../platform/shell-storage/shell-storage'
import { subscribeMirroredKey } from '../../storage/mirrored-storage-keys'
import { recentRepoOf } from './recent-repos'
import { refreshRecentPin } from './recent-pins'
import {
  editStoredRecentScreens,
  readStoredRecentScreens,
  type RecentScreensEdit
} from './recent-screens-storage'
import {
  mergeRecentScreens,
  recentScreenKey,
  repoMarker,
  REPO_SCREEN_KINDS,
  type RecentScreen,
  type RecentScreenKind
} from './recent-screen-rows'

// Screens opened on this device, newest first, for the top bar's Recent list.
export { RECENT_SCREENS_STORAGE_KEY }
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
let saving = 0
const listeners = new Set<() => void>()

function show(next: readonly RecentScreen[]): void {
  recent = next
  for (const listener of listeners) {
    listener()
  }
}

function load(): Promise<void> {
  return (loading ??= readStoredRecentScreens()
    .then((stored) => {
      if (stored) {
        show(mergeRecentScreens(recent, stored))
      }
      // An app that outgrew one value before the list was split splits it here.
      save((held) => held)
    })
    .catch(() => {}))
}

/** Edits the stored list, not this copy of it: the app and each page hold one, and any may be old or short. */
function save(edit: RecentScreensEdit): void {
  saving += 1
  void editStoredRecentScreens(edit).then((stored) => {
    saving -= 1
    if (stored && saving === 0) {
      show(stored)
    }
  })
}

function change(edit: RecentScreensEdit): void {
  const next = edit(recent)
  if (next !== recent) {
    show(next)
  }
  void load().then(() => save(edit))
}

/** Takes the other side's list, removals included. */
function adoptStored(): void {
  void readStoredRecentScreens().then(
    (stored) => {
      if (stored && saving === 0) {
        show(stored)
      }
    },
    () => {}
  )
}

for (const key of [RECENT_SCREENS_STORAGE_KEY, RECENT_SCREENS_MORE_STORAGE_KEY]) {
  subscribeMirroredKey(key, (_raw, source) => {
    if (source === 'page') {
      // Adopts the page's change, and splits the list again if that made its newest part too long.
      save((held) => held)
    }
  })
}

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
  const at = entry.at ?? Date.now()
  // A thinner record of the same screen (the shell's, beside the page's) keeps what the fuller one knew.
  const stamp = (held: readonly RecentScreen[]): RecentScreen => ({
    ...held.find((row) => recentScreenKey(row) === key),
    ...entry,
    ...(repo ? { repo } : {}),
    at
  })
  const stamped = stamp(recent)
  refreshRecentPin(stamped)
  const top = recent[0]
  // Re-opening what is already on top only refreshes its time; a renamed tab takes its new facts.
  if (top && recentScreenKey(top) === key && sameFacts(top, stamped)) {
    if (stamped.at - top.at < 60_000) {
      return
    }
  }
  change((held) => {
    const row = stamp(held)
    const marker =
      row.repo && row.kind !== 'bot' && row.kind !== 'group'
        ? [repoMarkerFor(held, row.hostId, row.repo, row.targetId, at)]
        : []
    return mergeRecentScreens([row, ...marker], held)
  })
}

function repoMarkerFor(
  held: readonly RecentScreen[],
  hostId: string,
  repo: string,
  targetId: string,
  at: number
): RecentScreen {
  const key = recentScreenKey({ kind: 'repo', hostId, targetId, repo })
  const known = held.find((row) => recentScreenKey(row) === key)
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
  const at = entry.at ?? Date.now()
  change((held) =>
    mergeRecentScreens([repoMarkerFor(held, entry.hostId, entry.repo, entry.targetId, at)], held)
  )
}

/** Forgets a repo and every row filed under it; a null host forgets it on every computer. */
export function removeRecentRepo(hostId: string | null, repo: string): void {
  const name = repo.toLowerCase()
  change(
    keeping(
      (row) =>
        (hostId !== null && row.hostId !== hostId) ||
        row.kind === 'bot' ||
        row.kind === 'group' ||
        (row.repo ?? recentRepoOf(row.hostId, row.targetId))?.toLowerCase() !== name
    )
  )
}

function keeping(keep: (row: RecentScreen) => boolean): RecentScreensEdit {
  return (held) => (held.every(keep) ? held : held.filter(keep))
}

function sameFacts(a: RecentScreen, b: RecentScreen): boolean {
  const facts = (row: RecentScreen) =>
    JSON.stringify(Object.entries({ ...row, at: 0 }).sort(([x], [y]) => x.localeCompare(y)))
  return facts(a) === facts(b)
}

/** Drops a workspace's rows of other kinds, e.g. a bot's tabs once its chat is known as the bot's. */
export function forgetRecentScreensOf(hostId: string, targetId: string, keep: RecentScreenKind) {
  change(keeping((row) => row.hostId !== hostId || row.targetId !== targetId || row.kind === keep))
}

/** Names the repo of a host's rows recorded without one, once the host's list says it. */
export function fileRecentScreensUnderRepos(hostId: string): void {
  const repoFor = (row: RecentScreen) =>
    row.hostId === hostId && !row.repo && row.kind !== 'bot' && row.kind !== 'group'
      ? recentRepoOf(hostId, row.targetId)
      : undefined
  if (recent.some(repoFor)) {
    change((held) =>
      held.some(repoFor)
        ? held.map((row) => {
            const repo = repoFor(row)
            return repo ? { ...row, repo } : row
          })
        : held
    )
  }
}

export function removeRecentScreen(entry: RecentScreen): void {
  const key = recentScreenKey(entry)
  change(keeping((row) => recentScreenKey(row) !== key))
}

/** Drops a session's rows, whether it was recorded as an agent or as a terminal. */
export function forgetRecentSession(
  session: Pick<RecentScreen, 'hostId' | 'targetId' | 'paneKey'>
) {
  change(
    keeping(
      (row) =>
        row.hostId !== session.hostId ||
        row.targetId !== session.targetId ||
        row.paneKey !== session.paneKey
    )
  )
}

/** Puts a removed row back at its own time, so in its old place. */
export function restoreRecentScreen(entry: RecentScreen): void {
  change((held) => mergeRecentScreens([entry], held))
}

/** Forgets what this device opened; the computers' open sessions still list themselves. */
export function clearRecentScreens(): void {
  change(() => EMPTY)
}

export function useRecentScreens(): readonly RecentScreen[] {
  // In a page: the app or another page may have changed the list while this one was open.
  const pushed = useShellStorage()
  const main = pushed?.[RECENT_SCREENS_STORAGE_KEY]
  const more = pushed?.[RECENT_SCREENS_MORE_STORAGE_KEY]
  useEffect(() => {
    if (main !== undefined || more !== undefined) {
      adoptStored()
    }
  }, [main, more])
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
