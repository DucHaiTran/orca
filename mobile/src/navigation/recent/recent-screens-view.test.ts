import { act, create, type ReactTestRenderer } from 'react-test-renderer'
import { createElement } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'

const store = vi.hoisted(() => new Map<string, string>())
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (key: string) => store.get(key) ?? null,
    setItem: async (key: string, value: string) => void store.set(key, value),
    removeItem: async (key: string) => void store.delete(key)
  }
}))

beforeEach(() => store.clear())

/** Recent's saved view as a newly started app or page reads it. */
async function start() {
  vi.resetModules()
  const view = await import('./recent-screens-view')
  const seen: { folds: readonly string[]; mode: string } = { folds: [], mode: '' }
  function Reader() {
    seen.folds = view.useRecentFolds()
    seen.mode = view.useRecentScreensView()
    return null
  }
  let renderer: ReactTestRenderer | undefined
  await act(async () => {
    renderer = create(createElement(Reader))
  })
  return { view, seen, stop: () => act(() => renderer?.unmount()) }
}

it('keeps a folded computer folded after a restart, apart from a repo of the same name', async () => {
  const first = await start()
  const key = first.view.recentComputerFoldKey('orca')
  await act(async () => {
    first.view.setRecentScreensView('computer')
    first.view.toggleRecentFold(key)
    first.view.toggleRecentFold('repo\0orca')
  })
  first.stop()

  const second = await start()
  expect(second.seen).toEqual({ mode: 'computer', folds: ['computer\0orca', 'repo\0orca'] })
  await act(async () => second.view.toggleRecentFold(key))
  second.stop()

  const third = await start()
  expect(third.seen.folds).toEqual(['repo\0orca'])
  third.stop()
})
