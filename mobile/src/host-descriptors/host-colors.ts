import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { useKnownHostIds } from '../navigation/recent/host-offline-status'
import { loadHosts, peekHosts } from '../host-catalog/host-store'
import { Platform } from 'react-native'
import { useMobileColorScheme } from '../theme/use-mobile-color-scheme'
import {
  HOST_PALETTE,
  assignHostColorSlots,
  hostColorSlot
} from '../../../src/shared/host-colors/host-color-palette'

export { assignHostColorSlots }

let slots: ReadonlyMap<string, number> = assignHostColorSlots(
  (peekHosts() ?? []).map((host) => host.id)
)
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const readSlots = (): ReadonlyMap<string, number> => slots

function refreshSlots(): Promise<void> {
  return (loading ??= loadHosts()
    .then((hosts) => {
      const next = assignHostColorSlots(hosts.map((host) => host.id))
      const same =
        next.size === slots.size && [...next].every(([id, slot]) => slots.get(id) === slot)
      if (!same) {
        slots = next
        for (const listener of listeners) {
          listener()
        }
      }
    })
    .catch(() => {})
    .finally(() => {
      loading = null
    }))
}

/** A computer's color for the current theme. */
export function useHostColor(hostId: string): string {
  const scheme = useMobileColorScheme()
  const known = useSyncExternalStore(subscribe, readSlots, readSlots)
  const listed = known.has(hostId)
  useEffect(() => {
    if (!listed) {
      void refreshSlots()
    }
  }, [listed])
  // A page's own list holds one computer, so two that share a slot would look alike there.
  const pairedIds = useKnownHostIds()
  const paired = useMemo(
    () => (Platform.OS === 'web' && pairedIds ? assignHostColorSlots(pairedIds.split('\n')) : null),
    [pairedIds]
  )
  const slot = paired?.get(hostId) ?? known.get(hostId) ?? hostColorSlot(hostId)
  return HOST_PALETTE[slot]![scheme]
}
