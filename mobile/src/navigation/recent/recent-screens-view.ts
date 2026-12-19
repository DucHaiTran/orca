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

let view: RecentScreensView = DEFAULT_VIEW
let revision = 0
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

function publish(next: RecentScreensView): void {
  if (next !== view) {
    view = next
    for (const listener of listeners) {
      listener()
    }
  }
}

subscribeMirroredKey(RECENT_SCREENS_VIEW_STORAGE_KEY, (raw) => publish(parse(raw)))

function subscribe(listener: () => void): () => void {
  const loadRevision = revision
  loading ??= readMirroredKeyOrStore(RECENT_SCREENS_VIEW_STORAGE_KEY)
    .then((raw) => {
      // A choice made while reading is newer than what storage held.
      if (revision === loadRevision) {
        publish(parse(raw))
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
  revision += 1
  publish(next)
  // `grouped` keeps a page from before Bots first on its grouped list.
  const saved = { mode: next, grouped: next !== 'flat' }
  void persistMirrored(RECENT_SCREENS_VIEW_STORAGE_KEY, JSON.stringify(saved)).catch(
    (error: unknown) => console.warn('Recent view could not be saved', error)
  )
}

export function useRecentScreensView(): RecentScreensView {
  return useSyncExternalStore(subscribe, read, read)
}
