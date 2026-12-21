import { fixedKeyPadPageKeyIds } from './terminal-key-pad-fixed-order'
import {
  KEY_PAD_PAGE_KEYS,
  changeKeys,
  moveKeyOnPage,
  removeKeyFromPage,
  type TerminalKeyPadPagesChange
} from './terminal-key-pad'

/** Inserts a key before slot `index` and shifts the rest over; a full page is left as it is. */
export function insertKeyOnPage(
  pageId: string,
  keyId: string,
  index: number
): TerminalKeyPadPagesChange {
  return changeKeys(pageId, (keyIds) => {
    const rest = keyIds.filter((id) => id !== keyId)
    if (rest.length >= KEY_PAD_PAGE_KEYS) {
      return keyIds
    }
    rest.splice(Math.min(Math.max(0, index), rest.length), 0, keyId)
    return rest
  })
}

/**
 * Drops a held key on slot `toIndex` of any page: the fixed keys move among themselves, the user's
 * across their pages while the target has room.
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
      return moveKeyOnPage(fromPageId, keyId, toIndex)(pages)
    }
    if (to.keyIds.length >= KEY_PAD_PAGE_KEYS && !to.keyIds.includes(keyId)) {
      return pages
    }
    return insertKeyOnPage(toPageId, keyId, toIndex)(removeKeyFromPage(fromPageId, keyId)(pages))
  }
}
