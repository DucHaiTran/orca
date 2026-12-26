import { beforeEach, expect, it, vi } from 'vitest'
import {
  pageMayWriteStorageKey,
  pageStorageEntriesForInit,
  pageStorageForReader,
  pageStorageKeysForRoute,
  NEGOTIATED_PAGE_STORAGE_KEYS
} from '../../mobile-web-shell/page-storage/page-storage-keys'
import type { RecentScreen } from './recent-screen-rows'

// The app and a page it opened, each with its own modules, joined only by what the bridge carries.
const store = vi.hoisted(() => new Map<string, string>())
const HOST = 'host-1'
const ROUTE = { pathname: `/h/${HOST}/session/wt-1` }

function rows(count: number): RecentScreen[] {
  return Array.from({ length: count }, (_, index) => ({
    kind: 'agent',
    title: `Session number ${index} with a title of an ordinary length`,
    subtitle: 'some-workspace-name',
    hostId: index % 2 ? 'host-2' : HOST,
    targetId: `379c457b-8caf-4c5b-bd3b-89e59366323b::/media/disk/workspaces/orca/workspace-${index}`,
    path: `/media/disk/workspaces/orca/workspace-${index}`,
    paneKey: `41d4eed6-eeab-435b-ab1a-469500dcf0b5:1adf1dc6-3312-4916-bba0-61a9a16d60${index}`,
    agentType: 'claude',
    at: 10_000 - index
  }))
}

async function openApp() {
  vi.resetModules()
  vi.doMock('@react-native-async-storage/async-storage', () => ({
    default: {
      getItem: async (key: string) => store.get(key) ?? null,
      setItem: async (key: string, value: string) => void store.set(key, value),
      removeItem: async (key: string) => void store.delete(key),
      multiGet: async (keys: string[]) => keys.map((key) => [key, store.get(key) ?? null])
    }
  }))
  vi.doUnmock('./recent-screens-split')
  const mirror = await import('../../storage/mirrored-storage-keys')
  const screens = await import('./recent-screens')
  const keys = pageStorageKeysForRoute(HOST, ROUTE.pathname)
  mirror.retainMirroredStorage(keys)
  await mirror.hydrateMirroredStorage(keys)
  return {
    ...screens,
    mirror,
    held: () => pageStorageEntriesForInit(mirror.readMirroredStorage(keys))
  }
}

type App = Awaited<ReturnType<typeof openApp>>

async function openPage(app: App, declared: readonly string[] = NEGOTIATED_PAGE_STORAGE_KEYS) {
  vi.resetModules()
  const adapter = await import('../../mobile-web-shell/bridge/page-storage/page-async-storage')
  vi.doMock('@react-native-async-storage/async-storage', () => adapter)
  vi.doMock('./recent-screens-split', () => import('./recent-screens-split.web'))
  const given = () => {
    const { entries, oversize } = app.held()
    return pageStorageForReader({ storage: entries, storageOversize: oversize }, declared)
  }
  const first = given()
  adapter.publishPageStorage(
    first.storage,
    (key, value) => {
      if (pageMayWriteStorageKey(key, HOST, ROUTE, given())) {
        app.mirror.writeMirroredStorage(key, value)
      }
      return true
    },
    HOST,
    ROUTE.pathname,
    first.storageOversize
  )
  const screens = await import('./recent-screens')
  const { readStoredRecentScreens } = await import('./recent-screens-storage')
  return {
    ...screens,
    shown: async () => (await readStoredRecentScreens()) ?? [],
    refresh: () => {
      const next = given()
      adapter.refreshPageTerminalSettings(next.storage, next.storageOversize)
    }
  }
}

const titles = (list: readonly RecentScreen[]) => list.map((row) => row.title)
const saved = () =>
  ['orca:recentScreens', 'orca:recentScreensMore']
    .flatMap((key) => JSON.parse(store.get(key) ?? '[]') as RecentScreen[])
    .sort((a, b) => b.at - a.at)
    .map((row) => row.title)

beforeEach(() => store.clear())

it('gives a page the whole list once it outgrows one stored value', async () => {
  const all = rows(50)
  store.set('orca:recentScreens', JSON.stringify(all))
  expect(store.get('orca:recentScreens')!.length).toBeGreaterThan(16 * 1024)
  const app = await openApp()
  app.keepRecentRepo({ hostId: HOST, targetId: 'wt-1', repo: 'orca', at: 1 })
  await vi.waitFor(() => expect(saved()).toEqual([...titles(all), 'orca']))
  const page = await openPage(app)
  expect(titles(await page.shown())).toEqual([...titles(all), 'orca'])
})

it('never lets a page with an old or short list write over the rest', async () => {
  const all = rows(45)
  store.set('orca:recentScreens', JSON.stringify(all.slice(0, 2)))
  const app = await openApp()
  const page = await openPage(app)
  // The app's list grows while the page still holds two rows.
  for (const row of all.slice(2).toReversed()) {
    app.recordRecentScreen(row)
  }
  await vi.waitFor(() => expect(saved()).toEqual(titles(all)))
  page.refresh()
  page.recordRecentScreen({ ...all[1]!, paneKey: 'new', title: 'New here', at: 20_000 })
  await vi.waitFor(() => expect(saved()).toEqual(['New here', ...titles(all)]))
  // One from each stored part.
  page.removeRecentScreen(all[0]!)
  page.removeRecentScreen(all[44]!)
  await vi.waitFor(() => expect(saved()).toEqual(['New here', ...titles(all.slice(1, 44))]))
})

it('keeps the older rows when a page that knows only the first list writes it back', async () => {
  const all = rows(50)
  store.set('orca:recentScreens', JSON.stringify(all))
  const app = await openApp()
  app.fileRecentScreensUnderRepos(HOST)
  app.recordRecentScreen({ ...all[0]!, at: 10_001 })
  await vi.waitFor(() => expect(store.has('orca:recentScreensMore')).toBe(true))
  const older = NEGOTIATED_PAGE_STORAGE_KEYS.filter((key) => key !== 'orca:recentScreensMore')
  const page = await openPage(app, older)
  expect((await page.shown()).length).toBeGreaterThan(20)
  page.recordRecentScreen({ ...all[1]!, at: 20_000 })
  await vi.waitFor(() => expect(saved()[0]).toBe(all[1]!.title))
  expect(new Set(saved())).toEqual(new Set(titles(all)))
})
