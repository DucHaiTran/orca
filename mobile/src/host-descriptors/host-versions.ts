import { useEffect, useSyncExternalStore } from 'react'
import { Platform } from 'react-native'
import { HOST_VERSIONS_STORAGE_KEY } from '../mobile-web-shell/page-storage/page-storage-keys'
import { useShellStorage } from '../platform/shell-storage/shell-storage'
import { persistMirrored, readMirroredKeyOrStore } from '../storage/mirrored-storage-keys'
import type { HostStatusReply } from '../transport/hosts/host-status-reply-schema'
import { loadHostAppVersion } from './host-app-version-store'
import { hostVersionFromStatus, type HostVersion } from './host-version-label'

type HostVersions = Readonly<Record<string, HostVersion>>

let versions: HostVersions = {}
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

function parse(raw: string | null | undefined): HostVersions {
  try {
    const value: unknown = raw ? JSON.parse(raw) : null
    return value && typeof value === 'object'
      ? Object.fromEntries(
          Object.entries(value as Record<string, HostVersion | null>).filter(
            (entry): entry is [string, HostVersion] => typeof entry[1]?.version === 'string'
          )
        )
      : {}
  } catch {
    return {}
  }
}

function adopt(next: HostVersions): boolean {
  if (JSON.stringify(next) === JSON.stringify(versions)) {
    return false
  }
  versions = next
  for (const listener of listeners) {
    listener()
  }
  return true
}

// What this launch already heard outranks the store.
function load(): Promise<void> {
  loading ??= readMirroredKeyOrStore(HOST_VERSIONS_STORAGE_KEY)
    .catch(() => null)
    .then((raw) => void adopt({ ...parse(raw), ...versions }))
  return loading
}

function change(next: (held: HostVersions) => HostVersions): void {
  if (!adopt(next(versions)) || Platform.OS === 'web') {
    return
  }
  void load().then(() =>
    persistMirrored(HOST_VERSIONS_STORAGE_KEY, JSON.stringify(versions)).catch(() => {})
  )
}

/** Keeps what a status read already said; asks the computer nothing. */
export function recordHostVersion(hostId: string, status: HostStatusReply): void {
  const heard = hostVersionFromStatus(status)
  if (heard) {
    change((held) => ({ ...held, [hostId]: heard }))
  }
}

export function forgetHostVersion(hostId: string): void {
  void load().then(() =>
    change((held) => Object.fromEntries(Object.entries(held).filter(([id]) => id !== hostId)))
  )
}

function subscribe(listener: () => void): () => void {
  void load()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** A computer's Orca as last heard, kept while it is offline and across restarts. */
export function useHostVersion(hostId: string | undefined): HostVersion | null {
  const pushed = useShellStorage()?.[HOST_VERSIONS_STORAGE_KEY]
  useEffect(() => {
    if (pushed !== undefined) {
      adopt({ ...versions, ...parse(pushed) })
    }
  }, [pushed])
  const held = useSyncExternalStore(
    subscribe,
    () => (hostId ? versions[hostId] : undefined),
    () => undefined
  )
  const missing = held === undefined
  useEffect(() => {
    if (!hostId || !missing) {
      return
    }
    // A computer offline since before this app kept builds: its number alone was stored.
    void load()
      .then(() => loadHostAppVersion(hostId))
      .then((version) => {
        if (version && !versions[hostId]) {
          change((current) => ({ ...current, [hostId]: { version } }))
        }
      })
  }, [hostId, missing])
  return held ?? null
}
