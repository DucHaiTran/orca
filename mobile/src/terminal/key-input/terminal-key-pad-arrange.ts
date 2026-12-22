import { fixedKeyPadPageKeyIds } from './terminal-key-pad-fixed-order'
import {
  KEY_PAD_COLUMNS,
  KEY_PAD_PAGE_KEYS,
  changeKeys,
  removeKeyFromPage,
  slotsWithout,
  type TerminalKeyPadPagesChange,
  type TerminalKeyPadSlots
} from './terminal-key-pad'

type Side = 'before' | 'after'

/** The nearest empty slot that can take the shift: in the same row if it has one, `first` way first. */
function gapNear(slots: TerminalKeyPadSlots, at: number, first: 1 | -1): number {
  const row = Math.floor(at / KEY_PAD_COLUMNS)
  const nearest = (by: 1 | -1, sameRow: boolean) => {
    for (let slot = at + by; slot >= 0 && slot < KEY_PAD_PAGE_KEYS; slot += by) {
      if (sameRow && Math.floor(slot / KEY_PAD_COLUMNS) !== row) {
        return -1
      }
      if ((slots[slot] ?? null) === null) {
        return slot
      }
    }
    return -1
  }
  const other = first === 1 ? -1 : 1
  return (
    [nearest(first, true), nearest(other, true), nearest(first, false), nearest(other, false)].find(
      (slot) => slot !== -1
    ) ?? -1
  )
}

/** Closes the empty slot `gap` and opens `at`, moving only the keys between them; null with no gap. */
function shiftInto(
  slots: TerminalKeyPadSlots,
  keyId: string,
  at: number,
  gap: number
): TerminalKeyPadSlots {
  const next = Array.from({ length: KEY_PAD_PAGE_KEYS }, (_, slot) => slots[slot] ?? null)
  next.splice(gap, 1)
  next.splice(at, 0, keyId)
  return next
}

/** Puts a key in exactly slot `index`; a key already there moves over by one, never to be replaced. */
function placeKey(
  slots: TerminalKeyPadSlots,
  keyId: string,
  index: number,
  first: 1 | -1
): TerminalKeyPadSlots {
  const rest = slotsWithout(slots, keyId)
  const gap = (rest[index] ?? null) === null ? index : gapNear(rest, index, first)
  return gap === -1 ? slots : shiftInto(rest, keyId, index, gap)
}

/** Fills the empty slot `index`, or else puts the key there and moves the one in it over. */
export function insertKeyOnPage(
  pageId: string,
  keyId: string,
  index: number
): TerminalKeyPadPagesChange {
  return changeKeys(pageId, (slots) => placeKey(slots, keyId, index, 1))
}

/** Inserts a key right beside another, moving over only the keys up to the nearest empty slot. */
export function insertKeyBeside(
  pageId: string,
  keyId: string,
  besideId: string,
  side: Side
): TerminalKeyPadPagesChange {
  return changeKeys(pageId, (slots) => {
    const rest = slotsWithout(slots, keyId)
    const beside = rest.indexOf(besideId)
    if (beside === -1) {
      return slots
    }
    const boundary = side === 'before' ? beside : beside + 1
    const next = side === 'before' ? beside - 1 : beside + 1
    const nextIsFree =
      Math.floor(next / KEY_PAD_COLUMNS) === Math.floor(beside / KEY_PAD_COLUMNS) &&
      (rest[next] ?? null) === null
    const gap = nextIsFree ? next : gapNear(rest, beside, 1)
    if (gap === -1) {
      return slots
    }
    // A gap behind the boundary pulls it back by one when it closes.
    return shiftInto(rest, keyId, gap < boundary ? boundary - 1 : boundary, gap)
  })
}

/**
 * Drops a held key on slot `toIndex` of any page: the fixed keys move among themselves, the user's
 * to any slot, empty or not, across their pages while the target has room.
 */
export function moveKeyPadKey(
  fromPageId: string,
  keyId: string,
  toPageId: string,
  toIndex: number
): TerminalKeyPadPagesChange {
  return (pages) => {
    const from = pages.find((page) => page.id === fromPageId)
    const to = pages.find((page) => page.id === toPageId)
    if (!from || !to || from.kind !== to.kind) {
      return pages
    }
    if (to.kind === 'fixed') {
      const order = fixedKeyPadPageKeyIds(to)
      if (!order.includes(keyId)) {
        return pages
      }
      const rest = order.filter((id) => id !== keyId)
      rest.splice(Math.min(Math.max(0, toIndex), rest.length), 0, keyId)
      return pages.map((page) => (page.kind === 'fixed' ? { ...page, keyIds: rest } : page))
    }
    if (from.kind !== 'keys' || !from.keyIds.includes(keyId)) {
      return pages
    }
    if (fromPageId === toPageId) {
      // The keys between shift toward the slot it left.
      const first = from.keyIds.indexOf(keyId) < toIndex ? -1 : 1
      return changeKeys(toPageId, (slots) => placeKey(slots, keyId, toIndex, first))(pages)
    }
    const placed = insertKeyOnPage(toPageId, keyId, toIndex)(pages)
    const landed = placed.some(
      (page) => page.id === toPageId && page.kind === 'keys' && page.keyIds.includes(keyId)
    )
    return landed ? removeKeyFromPage(fromPageId, keyId)(placed) : pages
  }
}
