// Each computer's mark on the rows that name it: tones a 400 shade lifts off a dark page and a 600
// shade holds on a light one, far enough apart to tell two computers side by side.
export const HOST_PALETTE: readonly { dark: string; light: string }[] = [
  { dark: '#60a5fa', light: '#2563eb' },
  { dark: '#34d399', light: '#059669' },
  { dark: '#fbbf24', light: '#d97706' },
  { dark: '#f472b6', light: '#db2777' },
  { dark: '#a78bfa', light: '#7c3aed' },
  { dark: '#22d3ee', light: '#0891b2' },
  { dark: '#fb923c', light: '#ea580c' },
  { dark: '#a3e635', light: '#65a30d' }
]

export function hostColorHash(text: string): number {
  let value = 0x811c9dc5
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index)
    value = Math.imul(value, 0x01000193) >>> 0
  }
  return value
}

/** A host's palette slot from its id alone, for a host outside any known list. */
export function hostColorSlot(hostId: string): number {
  return hostColorHash(hostId) % HOST_PALETTE.length
}

/**
 * Each host's palette slot, from its id alone; hosts that land on one slot take the next free ones
 * in id order, so two computers side by side differ while any count fits the palette.
 */
export function assignHostColorSlots(hostIds: readonly string[]): Map<string, number> {
  const slots = new Map<string, number>()
  const used = new Set<number>()
  const ordered = [...new Set(hostIds)].sort(
    (a, b) => hostColorHash(a) - hostColorHash(b) || a.localeCompare(b)
  )
  for (const id of ordered) {
    let slot = hostColorSlot(id)
    for (let tries = 0; used.has(slot) && tries < HOST_PALETTE.length; tries += 1) {
      slot = (slot + 1) % HOST_PALETTE.length
    }
    used.add(slot)
    slots.set(id, slot)
  }
  return slots
}
