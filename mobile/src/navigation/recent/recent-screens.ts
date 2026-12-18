import { useEffect, useSyncExternalStore } from 'react'
import {
  persistMirrored,
  readMirroredKeyOrStore,
  subscribeMirroredKey
} from '../../storage/mirrored-storage-keys'

// Screens opened on this device, newest first, for the top bar's Recent list.
export const RECENT_SCREENS_STORAGE_KEY = 'orca:recentScreens'
export const RECENT_SCREENS_LIMIT = 50

export type RecentScreenKind =
  | 'agent'
  | 'terminal'
  | 'bot'
  | 'workspace'
  | 'files'
  | 'agentHistory'
  | 'gitGraph'
  | 'group'

export type RecentScreen = {
  kind: RecentScreenKind
  title: string
  /** The workspace or bot the screen belongs to. */
  subtitle?: string
  hostId: string
  /** A workspace id, or a bot group's id for `group`. */
  targetId: string
  paneKey?: string
  executionHost?: string
  /** The agent's id, for its logo once the session is gone. */
  agentType?: string
  /** The workspace folder on its computer, for Copy path. */
  path?: string
  at: number
}

const KINDS: ReadonlySet<string> = new Set<RecentScreenKind>([
  'agent',
  'terminal',
  'bot',
  'workspace',
  'files',
  'agentHistory',
  'gitGraph',
  'group'
])
const EMPTY: readonly RecentScreen[] = []
const MAX_TEXT = 1024

export function recentScreenKey(
  entry: Pick<RecentScreen, 'kind' | 'hostId' | 'targetId' | 'paneKey'>
) {
  // Tabs of one workspace share a route; the pane tells an agent from a terminal beside it.
  return [entry.kind, entry.hostId, entry.targetId, entry.paneKey ?? ''].join('\0')
}

function readEntry(value: unknown): RecentScreen | null {
  if (!value || typeof value !== 'object') {
    return null
  }
  const v = value as Record<string, unknown>
  const text = (key: string) =>
    typeof v[key] === 'string' && (v[key] as string).length > 0
      ? (v[key] as string).slice(0, MAX_TEXT)
      : undefined
  const kind = text('kind')
  const title = text('title')
  const hostId = text('hostId')
  const targetId = typeof v.targetId === 'string' ? v.targetId : undefined
  if (!kind || !KINDS.has(kind) || !title || !hostId || !targetId) {
    return null
  }
  const subtitle = text('subtitle')
  const paneKey = text('paneKey')
  const executionHost = text('executionHost')
  const path = text('path')
  const agentType = text('agentType')
  return {
    kind: kind as RecentScreenKind,
    title,
    hostId,
    targetId,
    at: typeof v.at === 'number' && Number.isFinite(v.at) ? v.at : 0,
    ...(subtitle ? { subtitle } : {}),
    ...(paneKey ? { paneKey } : {}),
    ...(executionHost ? { executionHost } : {}),
    ...(path ? { path } : {}),
    ...(agentType ? { agentType } : {})
  }
}

/** Newest first, one row per screen, at most RECENT_SCREENS_LIMIT. */
export function mergeRecentScreens(
  head: readonly RecentScreen[],
  tail: readonly RecentScreen[]
): RecentScreen[] {
  const seen = new Set<string>()
  const next: RecentScreen[] = []
  for (const entry of [...head, ...tail].sort((a, b) => b.at - a.at)) {
    const key = recentScreenKey(entry)
    if (!seen.has(key)) {
      seen.add(key)
      next.push(entry)
      if (next.length === RECENT_SCREENS_LIMIT) {
        break
      }
    }
  }
  return next
}

export function parseRecentScreens(raw: string | null): RecentScreen[] {
  if (!raw) {
    return []
  }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) {
      return []
    }
    return mergeRecentScreens(
      parsed.map(readEntry).filter((entry): entry is RecentScreen => entry !== null),
      []
    )
  } catch {
    return []
  }
}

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
  const stamped: RecentScreen = { ...entry, at: entry.at ?? Date.now() }
  const top = recent[0]
  // Re-opening what is already on top only refreshes its time; a renamed tab takes the new title.
  if (top && recentScreenKey(top) === recentScreenKey(stamped) && top.title === stamped.title) {
    if (stamped.at - top.at < 60_000) {
      return
    }
  }
  recent = mergeRecentScreens([stamped], recent)
  notify()
  persistRecent()
}

export function removeRecentScreen(entry: RecentScreen): void {
  const key = recentScreenKey(entry)
  recent = recent.filter((row) => recentScreenKey(row) !== key)
  notify()
  persistRecent()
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
