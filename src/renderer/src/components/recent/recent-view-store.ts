// Same tabs as the phone's Recent; "Bots first" is the default, the choice is kept per window profile.
const STORAGE_KEY = 'orca:recentView'

export type RecentView = 'bots' | 'computer' | 'flat'

function parse(raw: string | null): RecentView {
  return raw === 'computer' || raw === 'flat' ? raw : 'bots'
}

let view: RecentView | undefined
const listeners = new Set<() => void>()

export function readRecentView(): RecentView {
  if (view === undefined) {
    try {
      view = parse(localStorage.getItem(STORAGE_KEY))
    } catch {
      view = 'bots'
    }
  }
  return view
}

export function subscribeRecentView(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function setRecentView(next: RecentView): void {
  view = next
  try {
    localStorage.setItem(STORAGE_KEY, next)
  } catch {
    /* The choice still holds for this window. */
  }
  for (const listener of listeners) {
    listener()
  }
}
