import { useSyncExternalStore } from 'react'
import {
  persistMirrored,
  readMirroredKeyOrStore,
  subscribeMirroredKey
} from '../../storage/mirrored-storage-keys'

// Per device: whether the Recent list files rows under their repos or shows one timeline.
export const RECENT_SCREENS_VIEW_STORAGE_KEY = 'orca:recentScreensView'

function parse(raw: string | null): boolean {
  try {
    const value = raw ? (JSON.parse(raw) as { grouped?: unknown }) : null
    return typeof value?.grouped === 'boolean' ? value.grouped : true
  } catch {
    return true
  }
}

let grouped = true
let revision = 0
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

function publish(next: boolean): void {
  if (next !== grouped) {
    grouped = next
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

const read = (): boolean => grouped

export function setRecentScreensGrouped(next: boolean): void {
  revision += 1
  publish(next)
  void persistMirrored(RECENT_SCREENS_VIEW_STORAGE_KEY, JSON.stringify({ grouped: next })).catch(
    (error: unknown) => console.warn('Recent view could not be saved', error)
  )
}

export function useRecentScreensGrouped(): boolean {
  return useSyncExternalStore(subscribe, read, read)
}
