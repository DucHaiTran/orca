import AsyncStorage from '@react-native-async-storage/async-storage'
import { useEffect, useSyncExternalStore } from 'react'
import { useShellStorage } from '../../platform/shell-storage/shell-storage'
import { persistMirroredReadBack, subscribeMirroredKey } from '../../storage/mirrored-storage-keys'
import { readStoredCustomKeys, type CustomKey } from './terminal-custom-keys'
import { fixedKeyOrder } from './terminal-key-pad-fixed-order'
import { terminalKeyPadKey } from './terminal-key-pad-keys'
import { customToolbarItemId } from './terminal-toolbar-items'

export const TERMINAL_KEY_PAD_STORAGE_KEY = 'orca:terminal-key-pad'

export const KEY_PAD_COLUMNS = 7
export const KEY_PAD_PAGE_KEYS = 2 * KEY_PAD_COLUMNS
export const KEY_PAD_MAX_PAGES = 10

export type TerminalKeyPadSlots = (string | null)[]
export type TerminalKeyPadPage =
  /** The built-in keys, in the user's order once arranged. It can be hidden, never removed. */
  | { kind: 'fixed'; id: 'fixed'; hidden: boolean; keyIds?: string[] }
  /** The user's own page: what each of its 14 slots holds, null for an empty one before the last key. */
  | { kind: 'keys'; id: string; keyIds: TerminalKeyPadSlots }
export type TerminalKeyPadKeysPage = Extract<TerminalKeyPadPage, { kind: 'keys' }>

/** `pages` is absent until the user edits one, so the default keeps following their custom keys. */
export type TerminalKeyPad = {
  enabled: boolean
  pages?: TerminalKeyPadPage[]
  /** The number pad presses Enter after a number unless this is false. */
  numAutoEnter?: boolean
}

const DEFAULT_KEY_PAD: TerminalKeyPad = { enabled: true }
// Kept first on the default page, as 9remote does with its history key.
const DEFAULT_PAGE_KEY_IDS = ['history', 'paste']

/** The fixed page, then the user's custom keys on as many pages as they need. */
export function defaultTerminalKeyPadPages(customKeys: readonly CustomKey[]): TerminalKeyPadPage[] {
  const keyIds = [
    ...DEFAULT_PAGE_KEY_IDS,
    ...customKeys.filter((key) => key.visible !== false).map((key) => customToolbarItemId(key.id))
  ]
  const pages: TerminalKeyPadPage[] = [{ kind: 'fixed', id: 'fixed', hidden: false }]
  for (
    let at = 0;
    at < keyIds.length && pages.length < KEY_PAD_MAX_PAGES;
    at += KEY_PAD_PAGE_KEYS
  ) {
    pages.push({
      kind: 'keys',
      id: `page-${pages.length}`,
      keyIds: keyIds.slice(at, at + KEY_PAD_PAGE_KEYS)
    })
  }
  return pages
}

/** Empty slots after the last key aren't kept, so a page without gaps saves as it always has. */
function trimSlots(slots: TerminalKeyPadSlots): TerminalKeyPadSlots {
  return slots.slice(0, slots.findLastIndex((id) => id !== null) + 1)
}

export function keyPadKeyCount(slots: TerminalKeyPadSlots): number {
  return slots.filter((id) => id !== null).length
}

function parsePages(value: unknown): TerminalKeyPadPage[] | undefined {
  if (!Array.isArray(value)) {
    return undefined
  }
  const pages: TerminalKeyPadPage[] = []
  for (const entry of value) {
    if (!entry || typeof entry !== 'object' || !('id' in entry) || typeof entry.id !== 'string') {
      continue
    }
    const { id } = entry
    if (pages.some((page) => page.id === id)) {
      continue
    }
    if (id === 'fixed') {
      const order = 'keyIds' in entry && Array.isArray(entry.keyIds) ? entry.keyIds : null
      pages.push({
        kind: 'fixed',
        id,
        hidden: 'hidden' in entry && entry.hidden === true,
        ...(order && { keyIds: fixedKeyOrder(order) })
      })
    } else if ('keyIds' in entry && Array.isArray(entry.keyIds)) {
      const saved: unknown[] = entry.keyIds
      const slots = saved
        .slice(0, KEY_PAD_PAGE_KEYS)
        .map((key, index) =>
          typeof key === 'string' && terminalKeyPadKey(key) && saved.indexOf(key) === index
            ? key
            : null
        )
      pages.push({ kind: 'keys', id, keyIds: trimSlots(slots) })
    }
  }
  if (!pages.some((page) => page.kind === 'fixed')) {
    pages.unshift({ kind: 'fixed', id: 'fixed', hidden: false })
  }
  return pages
}

/** On unless it was turned off, so installs from before the pad get it. */
export function parseTerminalKeyPad(raw: string | null): TerminalKeyPad {
  try {
    const value: unknown = JSON.parse(raw ?? 'null')
    if (!value || typeof value !== 'object') {
      return DEFAULT_KEY_PAD
    }
    const pages = parsePages('pages' in value ? value.pages : undefined)
    return {
      enabled: !('enabled' in value && value.enabled === false),
      ...(pages && { pages }),
      ...('numAutoEnter' in value && value.numAutoEnter === false && { numAutoEnter: false })
    }
  } catch {
    return DEFAULT_KEY_PAD
  }
}

/** Every page, hidden ones too; a custom key that no longer exists leaves its slot empty. */
export function terminalKeyPadPages(
  pad: TerminalKeyPad,
  customKeys: readonly CustomKey[]
): TerminalKeyPadPage[] {
  if (!pad.pages) {
    return defaultTerminalKeyPadPages(customKeys)
  }
  const customIds = new Set(customKeys.map((key) => key.id))
  return pad.pages.map((page) =>
    page.kind === 'fixed'
      ? page
      : {
          ...page,
          keyIds: trimSlots(
            page.keyIds.map((id) => {
              const key = id === null ? null : terminalKeyPadKey(id)
              return key?.kind === 'custom' && !customIds.has(key.customId) ? null : id
            })
          )
        }
  )
}

/** The pages to swipe between; the fixed one stands in when nothing else is left. */
export function visibleTerminalKeyPadPages(
  pages: readonly TerminalKeyPadPage[]
): TerminalKeyPadPage[] {
  const shown = pages.filter((page) => page.kind === 'keys' || !page.hidden)
  return shown.length > 0 ? shown : [{ kind: 'fixed', id: 'fixed', hidden: false }]
}

export type TerminalKeyPadPagesChange = (pages: TerminalKeyPadPage[]) => TerminalKeyPadPage[]

export function changeKeys(
  pageId: string,
  change: (slots: TerminalKeyPadSlots) => TerminalKeyPadSlots
) {
  return (pages: TerminalKeyPadPage[]): TerminalKeyPadPage[] =>
    pages.map((page) =>
      page.kind === 'keys' && page.id === pageId
        ? { ...page, keyIds: trimSlots(change(page.keyIds)) }
        : page
    )
}

/** The page's slots with `keyId` lifted out, so a key placed again never appears twice. */
export function slotsWithout(slots: TerminalKeyPadSlots, keyId: string): TerminalKeyPadSlots {
  return slots.map((id) => (id === keyId ? null : id))
}

/** Puts a key in place of `replacedId`, else after the last key, else in the first empty slot. */
export function putKeyOnPage(
  pageId: string,
  keyId: string,
  replacedId: string | null
): TerminalKeyPadPagesChange {
  return changeKeys(pageId, (slots) => {
    if (keyId === replacedId) {
      return slots
    }
    const rest = trimSlots(slotsWithout(slots, keyId))
    const replaced = replacedId === null ? -1 : rest.indexOf(replacedId)
    const at =
      replaced >= 0 ? replaced : rest.length < KEY_PAD_PAGE_KEYS ? rest.length : rest.indexOf(null)
    if (at === -1) {
      return slots
    }
    rest[at] = keyId
    return rest
  })
}

/** Its slot stays empty; the other keys keep theirs. */
export function removeKeyFromPage(pageId: string, keyId: string): TerminalKeyPadPagesChange {
  return changeKeys(pageId, (slots) => slotsWithout(slots, keyId))
}

export function moveKeyToPage(
  fromPageId: string,
  toPageId: string,
  keyId: string
): TerminalKeyPadPagesChange {
  return (pages) => {
    const target = pages.find((page) => page.id === toPageId)
    if (
      target?.kind !== 'keys' ||
      (keyPadKeyCount(target.keyIds) >= KEY_PAD_PAGE_KEYS && !target.keyIds.includes(keyId))
    ) {
      return pages
    }
    return putKeyOnPage(toPageId, keyId, null)(removeKeyFromPage(fromPageId, keyId)(pages))
  }
}

export function addKeyPadPage(pages: TerminalKeyPadPage[]): TerminalKeyPadPage[] {
  if (pages.length >= KEY_PAD_MAX_PAGES) {
    return pages
  }
  let number = 1
  while (pages.some((page) => page.id === `page-${number}`)) {
    number += 1
  }
  return [...pages, { kind: 'keys', id: `page-${number}`, keyIds: [] }]
}

/** Removes a page of the user's; the fixed page only hides. */
export function removeKeyPadPage(pageId: string): TerminalKeyPadPagesChange {
  return (pages) => pages.filter((page) => page.kind === 'fixed' || page.id !== pageId)
}

export function moveKeyPadPage(pageId: string, by: -1 | 1): TerminalKeyPadPagesChange {
  return (pages) => {
    const from = pages.findIndex((page) => page.id === pageId)
    const to = from + by
    if (from === -1 || to < 0 || to >= pages.length) {
      return pages
    }
    const next = [...pages]
    next.splice(to, 0, ...next.splice(from, 1))
    return next
  }
}

export function setFixedKeyPadPageHidden(hidden: boolean): TerminalKeyPadPagesChange {
  return (pages) => pages.map((page) => (page.kind === 'fixed' ? { ...page, hidden } : page))
}

// One pad per device, shared by the terminal and Settings; null until storage has been read.
let current: TerminalKeyPad | null = null
let currentRaw: string | null = null
let revision = 0
const listeners = new Set<() => void>()

function publish(raw: string | null): void {
  revision += 1
  if (current !== null && raw === currentRaw) {
    return
  }
  currentRaw = raw
  current = parseTerminalKeyPad(raw)
  for (const listener of listeners) {
    listener()
  }
}

subscribeMirroredKey(TERMINAL_KEY_PAD_STORAGE_KEY, publish)

async function refreshTerminalKeyPad(): Promise<void> {
  const readAt = revision
  const raw = await AsyncStorage.getItem(TERMINAL_KEY_PAD_STORAGE_KEY).catch(() => undefined)
  // A choice saved while reading is newer; an unreadable store shows the default without saving it.
  if (revision === readAt && (raw !== undefined || current === null)) {
    publish(raw ?? null)
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useTerminalKeyPad(): TerminalKeyPad | null {
  const shellStorage = useShellStorage()
  // The page's store is refilled when the app returns from Settings.
  useEffect(() => void refreshTerminalKeyPad(), [shellStorage])
  return useSyncExternalStore(subscribe, () => current)
}

// Edits queue and each reads the last saved pad; an unreadable store rejects instead of being overwritten.
let writeTurn: Promise<unknown> = Promise.resolve()

function updatePad(
  change: (pad: TerminalKeyPad) => TerminalKeyPad | Promise<TerminalKeyPad>
): Promise<void> {
  const run = writeTurn.then(async () => {
    const saved = parseTerminalKeyPad(await AsyncStorage.getItem(TERMINAL_KEY_PAD_STORAGE_KEY))
    const next = await change(saved)
    await persistMirroredReadBack(
      TERMINAL_KEY_PAD_STORAGE_KEY,
      JSON.stringify({ version: 1, ...next })
    )
  })
  writeTurn = run.catch((error: unknown) => {
    console.warn('[key-pad] could not save the key pad', error)
  })
  return run
}

export function setTerminalKeyPadEnabled(enabled: boolean): Promise<void> {
  return updatePad((pad) => ({ ...pad, enabled }))
}

export function setTerminalNumPadAutoEnter(numAutoEnter: boolean): Promise<void> {
  return updatePad((pad) => {
    const next: TerminalKeyPad = { ...pad, numAutoEnter }
    if (numAutoEnter) {
      delete next.numAutoEnter
    }
    return next
  })
}

/** The first edit saves the default pages, with the custom keys stored at that moment. */
export function updateTerminalKeyPadPages(change: TerminalKeyPadPagesChange): Promise<void> {
  return updatePad(async (pad) => ({
    ...pad,
    pages: change(terminalKeyPadPages(pad, await readStoredCustomKeys()))
  }))
}

/** Back to the default pages. Custom keys themselves are kept. */
export function resetTerminalKeyPadPages(): Promise<void> {
  return updatePad((pad) => {
    const next = { ...pad }
    delete next.pages
    return next
  })
}
