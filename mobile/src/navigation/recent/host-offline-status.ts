import { useEffect, useSyncExternalStore } from 'react'
import { useShellStorage } from '../../platform/shell-storage/shell-storage'
import {
  persistMirrored,
  readMirroredKeyOrStore,
  subscribeMirroredKey
} from '../../storage/mirrored-storage-keys'
import { HOST_OFFLINE_STORAGE_KEY } from '../../mobile-web-shell/page-storage/page-storage-keys'

/** The computers that are offline now, and since when; null where this phone never saw it drop. */
export type OfflineHosts = Readonly<Record<string, { since: number | null }>>

/** Every paired computer's name: a page is told only its own computer's. */
export type HostNames = Readonly<Record<string, string>>

type HostConnectionOwner = {
  reconnect: (hostId: string) => void
  /** Asks every computer for a sign of life now. */
  check: () => void
}

const NONE: OfflineHosts = {}
const NO_NAMES: HostNames = {}

let offline: OfflineHosts = NONE
let names: HostNames = NO_NAMES
let known = false
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()
// Set in the app, which owns the connections; a page asks through the shared key instead.
let owner: HostConnectionOwner | null = null

type Stored = { offline: OfflineHosts; names: HostNames; reconnect?: string; check?: true }

function parse(raw: string | null): Stored {
  try {
    const value = raw ? (JSON.parse(raw) as Partial<Record<keyof Stored, unknown>>) : null
    const hosts = value?.offline && typeof value.offline === 'object' ? value.offline : {}
    const named = value?.names && typeof value.names === 'object' ? value.names : {}
    return {
      names: Object.fromEntries(
        Object.entries(named).filter(
          (entry): entry is [string, string] => typeof entry[1] === 'string'
        )
      ),
      offline: Object.fromEntries(
        Object.entries(hosts).map(([hostId, entry]) => {
          const since = (entry as { since?: unknown } | null)?.since
          return [hostId, { since: typeof since === 'number' ? since : null }]
        })
      ),
      ...(typeof value?.reconnect === 'string' ? { reconnect: value.reconnect } : {}),
      ...(value?.check === true ? { check: true as const } : {})
    }
  } catch {
    return { offline: NONE, names: NO_NAMES }
  }
}

function adopt(next: Pick<Stored, 'offline' | 'names'>): void {
  known = true
  if (JSON.stringify([next.offline, next.names]) !== JSON.stringify([offline, names])) {
    offline = next.offline
    names = next.names
    for (const listener of listeners) {
      listener()
    }
  }
}

function save(ask: Pick<Stored, 'reconnect' | 'check'> = {}): void {
  const value = JSON.stringify({ offline, names, ...ask })
  void persistMirrored(HOST_OFFLINE_STORAGE_KEY, value).catch(() => {})
}

subscribeMirroredKey(HOST_OFFLINE_STORAGE_KEY, (raw, source) => {
  if (!owner) {
    adopt(parse(raw))
    return
  }
  // The app's own list stands; a page only ever asks for a reconnect or a check.
  const { reconnect, check } = parse(raw)
  if (source === 'page') {
    save()
    if (reconnect) {
      owner.reconnect(reconnect)
    }
    if (check) {
      owner.check()
    }
  }
})

/** The app's side: publishes the list to its own Recent and to the open page. */
export function publishOfflineHosts(next: OfflineHosts, hostNames: HostNames): void {
  adopt({ offline: next, names: hostNames })
  save()
}

export function setHostConnectionOwner(next: HostConnectionOwner | null): void {
  owner = next
}

export function requestHostReconnect(hostId: string): void {
  if (owner) {
    owner.reconnect(hostId)
  } else {
    save({ reconnect: hostId })
  }
}

export function requestHostCheck(): void {
  if (owner) {
    owner.check()
  } else {
    // After the stored list is read, or this write would blank it for a moment.
    void loading?.then(() => save({ check: true }))
  }
}

/** The list as the last launch left it, for since-when after a restart. */
export async function readStoredOfflineHosts(): Promise<Stored> {
  return parse(await readMirroredKeyOrStore(HOST_OFFLINE_STORAGE_KEY).catch(() => null))
}

function subscribe(listener: () => void): () => void {
  if (!owner) {
    loading ??= readStoredOfflineHosts().then((stored) => {
      if (!known) {
        adopt(stored)
      }
    })
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useOfflineHosts(): OfflineHosts {
  // In a page: what the app pushed since. The app itself has no shell storage.
  const pushed = useShellStorage()?.[HOST_OFFLINE_STORAGE_KEY]
  useEffect(() => {
    if (pushed !== undefined) {
      adopt(parse(pushed))
    }
  }, [pushed])
  return useSyncExternalStore(
    subscribe,
    () => offline,
    () => NONE
  )
}

/** A computer's name as the app shows it, for one this page was not told about. */
export function useKnownHostName(hostId: string): string | undefined {
  return useSyncExternalStore(
    subscribe,
    () => names[hostId],
    () => undefined
  )
}
