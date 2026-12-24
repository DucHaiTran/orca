import { useSyncExternalStore } from 'react'
import {
  persistMirrored,
  readMirroredKeyOrStore,
  subscribeMirroredKey
} from '../../storage/mirrored-storage-keys'

// Per device: how the Recent list orders its rows.
export const RECENT_SCREENS_VIEW_STORAGE_KEY = 'orca:recentScreensView'

/** Bots on top then the rest, each computer's rows by repo, or one timeline. */
export type RecentScreensView = 'bots' | 'computer' | 'flat'

const DEFAULT_VIEW: RecentScreensView = 'bots'

function parse(raw: string | null): RecentScreensView {
  try {
    const value = raw ? (JSON.parse(raw) as { mode?: unknown; grouped?: unknown }) : null
    if (value?.mode === 'bots' || value?.mode === 'computer' || value?.mode === 'flat') {
      return value.mode
    }
    // Saved before Bots first existed: a grouped list moves to the new default once, a timeline stays.
    return value?.grouped === false ? 'flat' : DEFAULT_VIEW
  } catch {
    return DEFAULT_VIEW
  }
}

const NO_FOLDS: readonly string[] = []

/** What is folded: repos in Bots first by group key, computers in By computer by `recentComputerFoldKey`. */
function parseFolds(raw: string | null): readonly string[] {
  try {
    const value = raw ? (JSON.parse(raw) as { folded?: unknown }) : null
    const folded = Array.isArray(value?.folded)
      ? value.folded.filter((key): key is string => typeof key === 'string')
      : []
    return folded.length > 0 ? folded : NO_FOLDS
  } catch {
    return NO_FOLDS
  }
}

/** Its own prefix keeps a computer apart from a repo's group key. */
export function recentComputerFoldKey(hostId: string): string {
  return `computer\0${hostId}`
}

let view: RecentScreensView = DEFAULT_VIEW
let folds: readonly string[] = NO_FOLDS
let revision = 0
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

function publish(next: RecentScreensView, nextFolds: readonly string[]): void {
  if (next !== view || nextFolds.join('\n') !== folds.join('\n')) {
    view = next
    folds = nextFolds
    for (const listener of listeners) {
      listener()
    }
  }
}

subscribeMirroredKey(RECENT_SCREENS_VIEW_STORAGE_KEY, (raw) => publish(parse(raw), parseFolds(raw)))

function subscribe(listener: () => void): () => void {
  const loadRevision = revision
  loading ??= readMirroredKeyOrStore(RECENT_SCREENS_VIEW_STORAGE_KEY)
    .then((raw) => {
      // A choice made while reading is newer than what storage held.
      if (revision === loadRevision) {
        publish(parse(raw), parseFolds(raw))
      }
    })
    .catch(() => {})
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const read = (): RecentScreensView => view

export function setRecentScreensView(next: RecentScreensView): void {
  save(next, folds)
}

export function toggleRecentFold(key: string): void {
  save(view, folds.includes(key) ? folds.filter((other) => other !== key) : [...folds, key])
}

function save(next: RecentScreensView, nextFolds: readonly string[]): void {
  revision += 1
  publish(next, nextFolds)
  // `grouped` keeps a page from before Bots first on its grouped list.
  const saved = { mode: next, grouped: next !== 'flat', folded: nextFolds }
  void persistMirrored(RECENT_SCREENS_VIEW_STORAGE_KEY, JSON.stringify(saved)).catch(
    (error: unknown) => console.warn('Recent view could not be saved', error)
  )
}

export function useRecentScreensView(): RecentScreensView {
  return useSyncExternalStore(subscribe, read, read)
}

const readFolds = (): readonly string[] => folds

export function useRecentFolds(): readonly string[] {
  return useSyncExternalStore(subscribe, readFolds, readFolds)
}
