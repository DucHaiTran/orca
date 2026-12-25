import { useEffect, useSyncExternalStore } from 'react'
import { PAGE_STORAGE_MAX_VALUE_CHARS } from '../../mobile-web-shell/page-storage/page-storage-keys'
import { useShellStorage } from '../../platform/shell-storage/shell-storage'
import {
  persistMirrored,
  readMirroredKeyOrStore,
  subscribeMirroredKey
} from '../../storage/mirrored-storage-keys'
import { parseRecentEntries, recentScreenKey, type RecentScreen } from './recent-screen-rows'

// Kept apart from the Recent list: Clear, its row limit and an older host's page all rewrite that one.
export const RECENT_PINS_STORAGE_KEY = 'orca:recentPins'

const EMPTY: readonly RecentScreen[] = []
let pins: readonly RecentScreen[] = EMPTY
let shownRaw: string | null | undefined
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

/** What a pin holds on to: a session keeps its pin when its agent exits to a plain terminal. */
export function recentPinKey(entry: RecentScreen): string {
  return entry.kind === 'agent' || entry.kind === 'terminal'
    ? ['session', entry.hostId, entry.targetId, entry.paneKey ?? ''].join('\0')
    : recentScreenKey(entry)
}

function adopt(raw: string | null): void {
  if (raw === shownRaw) {
    return
  }
  shownRaw = raw
  pins = parseRecentEntries(raw)
  for (const listener of listeners) {
    listener()
  }
}

const readStored = () => readMirroredKeyOrStore(RECENT_PINS_STORAGE_KEY)

subscribeMirroredKey(RECENT_PINS_STORAGE_KEY, adopt)

let changes: Promise<unknown> = Promise.resolve()

/** Edits what storage holds now, one edit at a time: the app and a page both change it. */
function change(
  edit: (held: readonly RecentScreen[]) => readonly RecentScreen[]
): Promise<'saved' | 'full' | 'failed'> {
  const result = changes.then(async () => {
    try {
      const held = parseRecentEntries(await readStored())
      const next = edit(held)
      if (next === held) {
        return 'saved' as const
      }
      const value = JSON.stringify(next)
      // A page can't be handed a longer value, and would then show no pins at all.
      if (value.length > PAGE_STORAGE_MAX_VALUE_CHARS) {
        return 'full' as const
      }
      await persistMirrored(RECENT_PINS_STORAGE_KEY, value)
      return 'saved' as const
    } catch (error) {
      console.warn('Recent pins could not be saved', error)
      return 'failed' as const
    }
  })
  changes = result
  return result
}

const same = (entry: RecentScreen) => {
  const key = recentPinKey(entry)
  return (pin: RecentScreen) => recentPinKey(pin) === key
}

/** Pins rows after the ones already pinned. */
export function pinRecentScreens(entries: readonly RecentScreen[]) {
  return change((held) => {
    const added = entries.filter((entry) => !held.some(same(entry)))
    return added.length > 0 ? [...held, ...added] : held
  })
}

export function unpinRecentScreens(entries: readonly RecentScreen[]) {
  return change((held) => held.filter((pin) => !entries.some((entry) => same(entry)(pin))))
}

export const unpinRecentScreen = (entry: RecentScreen) => unpinRecentScreens([entry])

/** Keeps the pin of a session whose history was deleted, to say so. */
export function markRecentPinDeleted(entry: RecentScreen) {
  return change((held) =>
    held.some(same(entry))
      ? held.map((pin) => (same(entry)(pin) ? { ...pin, deleted: true as const } : pin))
      : held
  )
}

/** Gives a pin the title and facts its screen was just opened with, for once it leaves Recent. */
export function refreshRecentPin(entry: RecentScreen): void {
  void change((held) => {
    const known = held.find(same(entry))
    const next = known && { ...known, ...entry, at: known.at, deleted: undefined }
    return next && JSON.stringify(next) !== JSON.stringify(known)
      ? // Its time alone is not worth a write; the Recent row has that.
        held.map((pin) => (pin === known ? { ...next, at: entry.at } : pin))
      : held
  })
}

function subscribe(listener: () => void): () => void {
  loading ??= readStored()
    .then((raw) => {
      if (shownRaw === undefined) {
        adopt(raw)
      }
    })
    .catch(() => {})
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const read = (): readonly RecentScreen[] => pins

export function useRecentPins(): readonly RecentScreen[] {
  // In a page: the app's Recent may have changed them while this page was open.
  const pushed = useShellStorage()?.[RECENT_PINS_STORAGE_KEY]
  useEffect(() => {
    if (pushed !== undefined) {
      void readStored().then(adopt, () => {})
    }
  }, [pushed])
  return useSyncExternalStore(subscribe, read, () => EMPTY)
}
