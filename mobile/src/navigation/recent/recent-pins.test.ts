import { beforeEach, expect, it, vi } from 'vitest'
import type { RecentScreen } from './recent-screen-rows'

const store = vi.hoisted(() => new Map<string, string>())
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (key: string) => store.get(key) ?? null,
    setItem: async (key: string, value: string) => void store.set(key, value),
    removeItem: async (key: string) => void store.delete(key)
  }
}))

const row = (kind: RecentScreen['kind'], id: string, more: Partial<RecentScreen> = {}) => ({
  kind,
  title: id,
  hostId: 'h',
  targetId: `w-${id}`,
  at: 1,
  ...more
})
const chat = row('agent', 'chat', { paneKey: 'p1', repo: 'orca' })
const terminal = row('terminal', 'terminal', { paneKey: 'p2' })
const bot = row('bot', 'bot', { botId: 'b' })
const room = row('group', 'room')
const files = row('files', 'files', { repo: 'orca' })
const repo = row('repo', 'orca', { repo: 'orca' })

/** A fresh launch: module state gone, what was stored stays. */
async function launch() {
  vi.resetModules()
  const [pins, screens, { arrangeRecentPins }] = await Promise.all([
    import('./recent-pins'),
    import('./recent-screens'),
    import('./recent-pin-arrange')
  ])
  return { ...pins, ...screens, arrangeRecentPins }
}

const stored = (key: string): RecentScreen[] => JSON.parse(store.get(key) ?? '[]')
const titles = () => stored('orca:recentPins').map((pin) => pin.title)

beforeEach(() => store.clear())

it('keeps every kind of pin in the order pinned through a restart, a Clear and an older page', async () => {
  let app = await launch()
  for (const entry of [chat, terminal, bot, room, files, repo]) {
    await app.pinRecentScreens([entry])
  }
  app = await launch()
  app.recordRecentScreen({ ...terminal, at: 9 })
  app.clearRecentScreens()
  await vi.waitFor(() => expect(store.get('orca:recentScreens')).toBe('[]'))
  // An older host's page writes the list back without knowing of pins.
  store.set('orca:recentScreens', JSON.stringify([bot]))
  await app.unpinRecentScreen(files)
  expect(titles()).toEqual(['chat', 'terminal', 'bot', 'room', 'orca'])
})

it('edits what is stored now, so the app and an open page never drop each other’s pins', async () => {
  const app = await launch()
  await app.pinRecentScreens([chat])
  store.set('orca:recentPins', JSON.stringify([chat, bot]))
  await Promise.all([app.pinRecentScreens([room]), app.pinRecentScreens([files])])
  expect(titles()).toEqual(['chat', 'bot', 'room', 'files'])
})

it('holds a session whose agent exited to a terminal, under its new title', async () => {
  const app = await launch()
  await app.pinRecentScreens([chat, bot])
  app.recordRecentScreen({ ...chat, kind: 'terminal', title: 'zsh', at: 5 })
  await vi.waitFor(() => expect(titles()).toEqual(['zsh', 'bot']))
})

it('refuses a pin too many for a page to be handed, keeping the rest', async () => {
  const app = await launch()
  await app.pinRecentScreens([chat])
  expect(await app.pinRecentScreens([row('files', 'big', { path: 'x'.repeat(17_000) })])).toBe(
    'full'
  )
  expect(titles()).toEqual(['chat'])
})

it('lists each pin once, with a pinned repo’s rows under it and none left below', async () => {
  const { arrangeRecentPins } = await launch()
  const items = [chat, terminal, bot, files, repo].map((entry) => ({ entry, recorded: true }))
  const { pinned, rest } = arrangeRecentPins(items, [bot, repo, chat, room])
  expect(
    pinned.map(({ item, repo: group }) => [
      item.entry.title,
      group?.items.map(({ entry }) => entry.title) ?? null
    ])
  ).toEqual([
    ['bot', null],
    ['orca', ['orca', 'files']],
    ['chat', null],
    // Out of the Recent list, so drawn from the pin itself.
    ['room', null]
  ])
  expect(rest.map(({ entry }) => entry.title)).toEqual(['terminal'])
})

it('puts a removed row back in its old place', async () => {
  const app = await launch()
  for (const [index, entry] of [files, bot, room].entries()) {
    app.recordRecentScreen({ ...entry, repo: undefined, at: index + 1 })
  }
  await vi.waitFor(() => expect(stored('orca:recentScreens')).toHaveLength(3))
  const removed = stored('orca:recentScreens')[1]!
  app.removeRecentScreen(removed)
  await vi.waitFor(() => expect(stored('orca:recentScreens')).toHaveLength(2))
  app.restoreRecentScreen(removed)
  await vi.waitFor(() =>
    expect(stored('orca:recentScreens').map((entry) => entry.title)).toEqual([
      'room',
      'bot',
      'files'
    ])
  )
})

it('drops a session whose history was deleted, but keeps its pin to say so', async () => {
  const app = await launch()
  app.recordRecentScreen(chat)
  app.recordRecentScreen(files)
  await app.pinRecentScreens([chat, files])
  const { forgetDeletedSession } = await import('./forget-deleted-session')
  forgetDeletedSession({ hostId: 'h', worktreeId: 'w-chat', paneKey: 'p1' })
  await vi.waitFor(() => expect(stored('orca:recentPins')[0]?.deleted).toBe(true))
  expect(stored('orca:recentPins').map((pin) => pin.deleted)).toEqual([true, undefined])
  await vi.waitFor(() =>
    expect(stored('orca:recentScreens').map((entry) => entry.title)).not.toContain('chat')
  )
})
