import { useEffect, useSyncExternalStore } from 'react'
import { loadHosts, peekHosts } from '../host-catalog/host-store'
import { useMobileColorScheme } from '../theme/use-mobile-color-scheme'

// Each paired computer's mark on the rows that name it: tones a 400 shade lifts off the dark page and
// a 600 shade holds on the light one, far enough apart to tell two computers side by side.
const HOST_PALETTE: readonly { dark: string; light: string }[] = [
  { dark: '#60a5fa', light: '#2563eb' },
  { dark: '#34d399', light: '#059669' },
  { dark: '#fbbf24', light: '#d97706' },
  { dark: '#f472b6', light: '#db2777' },
  { dark: '#a78bfa', light: '#7c3aed' },
  { dark: '#22d3ee', light: '#0891b2' },
  { dark: '#fb923c', light: '#ea580c' },
  { dark: '#a3e635', light: '#65a30d' }
]

function hash(text: string): number {
  let value = 0x811c9dc5
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index)
    value = Math.imul(value, 0x01000193) >>> 0
  }
  return value
}

/**
 * Each host's palette slot, from its id alone; paired hosts that land on one slot take the next
 * free ones in id order, so two computers on one phone differ while any count fits the palette.
 */
export function assignHostColorSlots(hostIds: readonly string[]): Map<string, number> {
  const slots = new Map<string, number>()
  const used = new Set<number>()
  const ordered = [...new Set(hostIds)].sort((a, b) => hash(a) - hash(b) || a.localeCompare(b))
  for (const id of ordered) {
    let slot = hash(id) % HOST_PALETTE.length
    for (let tries = 0; used.has(slot) && tries < HOST_PALETTE.length; tries += 1) {
      slot = (slot + 1) % HOST_PALETTE.length
    }
    used.add(slot)
    slots.set(id, slot)
  }
  return slots
}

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
  const slot = known.get(hostId) ?? hash(hostId) % HOST_PALETTE.length
  return HOST_PALETTE[slot]![scheme]
}
