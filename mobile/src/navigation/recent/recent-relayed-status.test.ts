import { afterEach, expect, it, vi } from 'vitest'
import type { RecentScreen } from './recent-screen-rows'

const store = vi.hoisted(() => new Map<string, string>())
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (key: string) => store.get(key) ?? null,
    setItem: async (key: string, value: string) => void store.set(key, value),
    removeItem: async (key: string) => void store.delete(key)
  }
}))

const bot: RecentScreen = {
  kind: 'bot',
  title: 'Bot',
  hostId: 'other',
  targetId: 'home',
  botId: 'b',
  at: 1
}

afterEach(() => vi.useRealTimers())

it('hands a page the status the app read on another computer, and only its look once that is old', async () => {
  const app = await import('./host-offline-status')
  const { recentStatusKey } = await import('./recent-relayed-status')
  const status = { state: 'working' as const, needsYou: true as const, look: { avatar: 'x' } }
  const at = Date.now()
  app.publishOfflineHosts({ off: { since: 5 } }, { off: 'PC', other: 'Laptop' })
  app.publishRelayedStatuses({ at, rows: { [recentStatusKey(bot)]: status } })
  const parsed = await app.readStoredOfflineHosts()
  expect(parsed.offline).toEqual({ off: { since: 5 } })

  vi.resetModules()
  const { adoptRelayedStatuses, relayedStatusOf } = await import('./recent-relayed-status')
  adoptRelayedStatuses(parsed.statuses!)
  expect(relayedStatusOf(bot)).toEqual(status)
  vi.useFakeTimers({ now: at + 61_000 })
  expect(relayedStatusOf(bot)).toEqual({ look: { avatar: 'x' } })
})

it('drops a status too long to hand over rather than the offline list', async () => {
  const app = await import('./host-offline-status')
  app.publishOfflineHosts({ off: { since: 5 } }, { off: 'PC' })
  app.publishRelayedStatuses({ at: 1, rows: { a: { look: { avatar: 'x'.repeat(17_000) } } } })
  expect(await app.readStoredOfflineHosts()).toEqual({
    offline: { off: { since: 5 } },
    names: { off: 'PC' }
  })
})
