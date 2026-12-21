import AsyncStorage from '@react-native-async-storage/async-storage'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CustomKey } from './terminal-custom-keys'
import {
  addKeyPadPage,
  moveKeyOnPage,
  moveKeyPadPage,
  moveKeyToPage,
  parseTerminalKeyPad,
  putKeyOnPage,
  removeKeyPadPage,
  resetTerminalKeyPadPages,
  setFixedKeyPadPageHidden,
  setTerminalKeyPadEnabled,
  setTerminalNumPadAutoEnter,
  terminalKeyPadPages,
  updateTerminalKeyPadPages,
  visibleTerminalKeyPadPages,
  type TerminalKeyPadPage
} from './terminal-key-pad'
import { fixedKeyPadPageKeyIds } from './terminal-key-pad-fixed-order'
import { insertKeyOnPage, moveKeyPadKey } from './terminal-key-pad-arrange'

const store = vi.hoisted(() => new Map<string, string>())
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async (key: string) => store.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => void store.set(key, value)),
    removeItem: vi.fn(async (key: string) => void store.delete(key))
  }
}))

const PAD = 'orca:terminal-key-pad'
const CUSTOM = 'orca:custom-accessory-keys'
const LAYOUT = 'orca:terminal-accessory-layout'
const custom = (id: string, visible?: boolean): CustomKey => ({
  id,
  label: id,
  bytes: `${id}\r`,
  enter: false,
  ...(visible === undefined ? {} : { visible })
})
const savedPad = () => parseTerminalKeyPad(store.get(PAD) ?? null)
const keysOf = (pages: TerminalKeyPadPage[] | undefined, id: string) =>
  pages?.find((page) => page.kind === 'keys' && page.id === id)

beforeEach(() => {
  store.clear()
})

describe('an install from before the pad', () => {
  it('gets the pad, with every shown custom key carried onto pages of its own', () => {
    expect(parseTerminalKeyPad(null)).toEqual({ enabled: true })
    const keys = [
      custom('a'),
      custom('hidden', false),
      ...'bcdefghijklmn'.split('').map((id) => custom(id))
    ]
    expect(terminalKeyPadPages(parseTerminalKeyPad(null), keys)).toEqual([
      { kind: 'fixed', id: 'fixed', hidden: false },
      {
        kind: 'keys',
        id: 'page-1',
        keyIds: ['history', 'paste', ...'abcdefghijkl'.split('').map((id) => `custom:${id}`)]
      },
      { kind: 'keys', id: 'page-2', keyIds: ['custom:m', 'custom:n'] }
    ])
  })

  it('keeps those keys when the first edit saves the pages', async () => {
    store.set(CUSTOM, JSON.stringify([custom('build'), custom('test')]))
    await updateTerminalKeyPadPages(putKeyOnPage('page-1', 'tab', null))
    expect(keysOf(savedPad().pages, 'page-1')).toEqual({
      kind: 'keys',
      id: 'page-1',
      keyIds: ['history', 'paste', 'custom:build', 'custom:test', 'tab']
    })
  })
})

describe('switching the pad off and on', () => {
  it("leaves the toolbar's saved items, the custom keys and the pages as they were", async () => {
    const layout = JSON.stringify({ version: 2, toolbarItemIds: ['ctrl', 'custom:build'] })
    const customKeys = JSON.stringify([custom('build')])
    store.set(LAYOUT, layout)
    store.set(CUSTOM, customKeys)
    await updateTerminalKeyPadPages(addKeyPadPage)
    const { pages } = savedPad()
    await setTerminalKeyPadEnabled(false)
    expect(savedPad()).toEqual({ enabled: false, pages })
    await setTerminalKeyPadEnabled(true)
    expect(savedPad()).toEqual({ enabled: true, pages })
    expect(store.get(LAYOUT)).toBe(layout)
    expect(store.get(CUSTOM)).toBe(customKeys)
  })
})

describe('saving', () => {
  it('applies edits made together one after another', async () => {
    await Promise.all([
      updateTerminalKeyPadPages(putKeyOnPage('page-1', 'tab', null)),
      setTerminalKeyPadEnabled(false),
      updateTerminalKeyPadPages(putKeyOnPage('page-1', 'escape', null))
    ])
    expect(savedPad().enabled).toBe(false)
    expect(keysOf(savedPad().pages, 'page-1')).toMatchObject({
      keyIds: ['history', 'paste', 'tab', 'escape']
    })
  })

  it('never writes over pages it could not read', async () => {
    await updateTerminalKeyPadPages(putKeyOnPage('page-1', 'tab', null))
    const before = store.get(PAD)
    vi.spyOn(console, 'warn').mockImplementationOnce(() => {})
    vi.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('locked'))
    await expect(updateTerminalKeyPadPages(removeKeyPadPage('page-1'))).rejects.toThrow('locked')
    expect(store.get(PAD)).toBe(before)
  })

  it('resets the pages without forgetting custom keys or the switches', async () => {
    store.set(CUSTOM, JSON.stringify([custom('build')]))
    await setTerminalKeyPadEnabled(false)
    await setTerminalNumPadAutoEnter(false)
    await updateTerminalKeyPadPages(removeKeyPadPage('page-1'))
    await resetTerminalKeyPadPages()
    expect(savedPad()).toEqual({ enabled: false, numAutoEnter: false })
    expect(JSON.parse(store.get(CUSTOM)!)).toHaveLength(1)
  })
})

describe('reading a saved pad', () => {
  it('drops what it does not know, repeats and overflow, and never loses the fixed page', () => {
    const symbols = Array.from('|~/-_&*$;=+<>()', (symbol) => `chord::${symbol}`)
    const raw = JSON.stringify({
      version: 1,
      pages: [
        {
          kind: 'keys',
          id: 'page-3',
          keyIds: ['tab', 'nope', 'tab', 7, 'chord:hyper:k', 'custom:x']
        },
        { kind: 'keys', id: 'page-3', keyIds: [] },
        { kind: 'keys', id: 'page-4', keyIds: symbols },
        'junk'
      ]
    })
    expect(parseTerminalKeyPad(raw)).toEqual({
      enabled: true,
      pages: [
        { kind: 'fixed', id: 'fixed', hidden: false },
        { kind: 'keys', id: 'page-3', keyIds: ['tab', 'custom:x'] },
        { kind: 'keys', id: 'page-4', keyIds: symbols.slice(0, 14) }
      ]
    })
    expect(parseTerminalKeyPad('{broken')).toEqual({ enabled: true })
  })

  it('leaves out a custom key deleted elsewhere', () => {
    const pad = parseTerminalKeyPad(
      JSON.stringify({ pages: [{ id: 'page-1', keyIds: ['custom:gone', 'custom:kept'] }] })
    )
    expect(keysOf(terminalKeyPadPages(pad, [custom('kept')]), 'page-1')).toMatchObject({
      keyIds: ['custom:kept']
    })
  })
})

describe('editing pages', () => {
  const page = (id: string, ...keyIds: string[]): TerminalKeyPadPage => ({
    kind: 'keys',
    id,
    keyIds
  })
  const fixed = (hidden = false): TerminalKeyPadPage => ({ kind: 'fixed', id: 'fixed', hidden })

  it('adds up to ten pages, each with an id no other page has', () => {
    let pages: TerminalKeyPadPage[] = [fixed(), page('page-2')]
    pages = addKeyPadPage(pages)
    expect(pages.at(-1)).toEqual(page('page-1'))
    for (let count = 0; count < 20; count += 1) {
      pages = addKeyPadPage(pages)
    }
    expect(pages).toHaveLength(10)
    expect(new Set(pages.map(({ id }) => id)).size).toBe(10)
  })

  it('removes and moves pages, but only hides the fixed one', () => {
    const pages = [fixed(), page('a'), page('b')]
    expect(removeKeyPadPage('a')(pages)).toEqual([fixed(), page('b')])
    expect(removeKeyPadPage('fixed')(pages)).toEqual(pages)
    expect(moveKeyPadPage('fixed', 1)(pages)).toEqual([page('a'), fixed(), page('b')])
    expect(moveKeyPadPage('b', 1)(pages)).toEqual(pages)
    expect(moveKeyPadPage('fixed', -1)(pages)).toEqual(pages)
    expect(visibleTerminalKeyPadPages(setFixedKeyPadPageHidden(true)(pages))).toEqual([
      page('a'),
      page('b')
    ])
    expect(visibleTerminalKeyPadPages([fixed(true)])).toEqual([fixed()])
  })

  it('moves a dropped key to its slot and shifts the ones between', () => {
    const pages = [page('a', 'tab', 'enter', 'escape', 'space')]
    expect(moveKeyOnPage('a', 'tab', 2)(pages)).toEqual([
      page('a', 'enter', 'escape', 'tab', 'space')
    ])
    expect(moveKeyOnPage('a', 'space', 0)(pages)).toEqual([
      page('a', 'space', 'tab', 'enter', 'escape')
    ])
    expect(moveKeyOnPage('a', 'tab', 99)(pages)).toEqual([
      page('a', 'enter', 'escape', 'space', 'tab')
    ])
    expect(moveKeyOnPage('a', 'gone', 0)(pages)).toEqual(pages)
  })

  it('replaces the key in a slot, moving one that was already on the page', () => {
    const pages = [page('a', 'tab', 'enter', 'escape')]
    expect(putKeyOnPage('a', 'space', 'enter')(pages)).toEqual([
      page('a', 'tab', 'space', 'escape')
    ])
    expect(putKeyOnPage('a', 'escape', 'tab')(pages)).toEqual([page('a', 'escape', 'enter')])
    expect(putKeyOnPage('a', 'tab', 'tab')(pages)).toEqual(pages)
  })

  it('never drops a key on the way to a page with no room', () => {
    const full = page('full', ...Array.from('|~/-_&*$;=+<>(', (symbol) => `chord::${symbol}`))
    const pages = [page('a', 'tab'), full, page('b')]
    expect(moveKeyToPage('a', 'full', 'tab')(pages)).toEqual(pages)
    expect(putKeyOnPage('full', 'tab', null)(pages)).toEqual(pages)
    expect(moveKeyToPage('a', 'b', 'tab')(pages)).toEqual([page('a'), full, page('b', 'tab')])
  })

  it('inserts a key at any slot and shifts the rest, but not onto a full page', () => {
    const pages = [page('a', 'tab', 'enter', 'escape')]
    expect(insertKeyOnPage('a', 'space', 1)(pages)).toEqual([
      page('a', 'tab', 'space', 'enter', 'escape')
    ])
    expect(insertKeyOnPage('a', 'space', 0)(pages)).toEqual([
      page('a', 'space', 'tab', 'enter', 'escape')
    ])
    expect(insertKeyOnPage('a', 'space', 99)(pages)).toEqual([
      page('a', 'tab', 'enter', 'escape', 'space')
    ])
    expect(insertKeyOnPage('a', 'escape', 0)(pages)).toEqual([page('a', 'escape', 'tab', 'enter')])
    const full = page('full', ...Array.from('|~/-_&*$;=+<>(', (symbol) => `chord::${symbol}`))
    expect(insertKeyOnPage('full', 'tab', 3)([full])).toEqual([full])
  })

  it('drags a key to any slot of another page, and the fixed keys only among themselves', () => {
    const full = page('full', ...Array.from('|~/-_&*$;=+<>(', (symbol) => `chord::${symbol}`))
    const pages = [fixed(), page('a', 'tab', 'enter'), page('b', 'escape', 'space'), full]
    expect(moveKeyPadKey('a', 'tab', 'b', 1)(pages)).toEqual([
      fixed(),
      page('a', 'enter'),
      page('b', 'escape', 'tab', 'space'),
      full
    ])
    expect(moveKeyPadKey('a', 'tab', 'a', 1)(pages)[1]).toEqual(page('a', 'enter', 'tab'))
    expect(moveKeyPadKey('a', 'tab', 'full', 0)(pages)).toEqual(pages)
    expect(moveKeyPadKey('a', 'tab', 'fixed', 0)(pages)).toEqual(pages)

    const order = fixedKeyPadPageKeyIds({})
    const moved = moveKeyPadKey('fixed', 'escape', 'fixed', 13)(pages)
    const arranged = moved[0]
    expect(arranged?.kind === 'fixed' && fixedKeyPadPageKeyIds(arranged)).toEqual([
      ...order.slice(1),
      'escape'
    ])
    expect(moveKeyPadKey('fixed', 'escape', 'a', 0)(pages)).toEqual(pages)
    // The saved order survives a reload and keeps every fixed key once.
    const reloaded = parseTerminalKeyPad(
      JSON.stringify({ pages: [{ id: 'fixed', keyIds: ['tab', 'tab', 'nope'] }] })
    ).pages?.[0]
    expect(reloaded?.kind === 'fixed' && reloaded.keyIds).toEqual([
      'tab',
      ...order.filter((id) => id !== 'tab')
    ])
  })
})
