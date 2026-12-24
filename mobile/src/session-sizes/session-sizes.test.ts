import { beforeEach, expect, it, vi } from 'vitest'
import type { RpcClient } from '../transport/rpc/rpc-client-contract'
import type { SizeTarget } from './session-size-store'

const store = vi.hoisted(() => new Map<string, string>())
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (key: string) => store.get(key) ?? null,
    setItem: async (key: string, value: string) => void store.set(key, value),
    removeItem: async (key: string) => void store.delete(key)
  }
}))

const chat = (id: string): SizeTarget => ({
  kind: 'session',
  hostId: 'h',
  paneKey: `structured-agent-session:${id}`
})
const bot: SizeTarget = { kind: 'bot', hostId: 'h', homeWorktreeId: 'folder:b', path: '/bots/b' }

/** A fresh launch: module state gone, what was stored stays. */
async function launch() {
  vi.resetModules()
  const [sizes, reads, address] = await Promise.all([
    import('./session-size-store'),
    import('./session-size-reads'),
    import('../../../src/shared/agent-session/view/chat-pane-address')
  ])
  const target = (id: string): SizeTarget =>
    ({ ...chat(id), paneKey: address.chatPaneKey(id) }) as SizeTarget
  return { ...sizes, ...reads, target }
}

function computer(answer: (method: string) => unknown) {
  const sent: string[] = []
  const client = {
    sendRequest: async (method: string) => {
      sent.push(method)
      const result = answer(method)
      return result === null
        ? { ok: false, error: { code: 'method_not_found', message: 'no' } }
        : { ok: true, result }
    }
  } as unknown as RpcClient
  return { client, sent }
}

const details = (sizeBytes: number | null) => ({
  agent: 'claude',
  sessionId: 'agent-id',
  sizeBytes,
  lastPromptAt: null,
  lastActivityAt: null,
  codeMode: null
})

const settle = () => vi.advanceTimersByTimeAsync(2000)

beforeEach(() => {
  store.clear()
  vi.useFakeTimers()
})

it('asks once per turn, and keeps the size through a restart', async () => {
  let app = await launch()
  let size = 5
  const { client, sent } = computer(() => details(size))
  await app.readSize(client, app.target('a'), { turn: 1 })
  await settle()
  await app.readSize(client, app.target('a'), { turn: 1 })
  await settle()
  expect(sent).toHaveLength(1)

  app = await launch()
  await app.readSize(client, app.target('a'), { turn: 1 })
  await settle()
  expect(sent).toHaveLength(1)
  expect(app.storedSizeOf(app.sizeKeyOf(app.target('a')))).toMatchObject({
    sizeBytes: 5,
    sessionId: 'agent-id'
  })

  size = 9
  await app.readSize(client, app.target('a'), { turn: 2 })
  await settle()
  expect(app.storedSizeOf(app.sizeKeyOf(app.target('a')))?.sizeBytes).toBe(9)
})

it('leaves an older host blank, keeps the last size on a failure, and does not ask again at once', async () => {
  const app = await launch()
  const old = computer(() => null)
  const key = app.sizeKeyOf(app.target('a'))
  await app.readSize(old.client, app.target('a'), { turn: 1 })
  await settle()
  await app.readSize(old.client, app.target('a'), { turn: 1 })
  await settle()
  expect(old.sent).toHaveLength(1)
  expect(app.storedSizeOf(key)).toBeUndefined()

  app.noteSize(app.target('a'), { sizeBytes: 7, turn: 1, readAt: Date.now() })
  await app.readSize(old.client, app.target('a'), { turn: 2 })
  await settle()
  expect(app.storedSizeOf(key)?.sizeBytes).toBe(7)
})

it("adds up a bot's transcripts, and says nothing where it has none", async () => {
  const app = await launch()
  const { client } = computer(() => ({
    sessions: [{ sizeBytes: 3 }, { sizeBytes: 4 }, { title: 'no size' }],
    issues: []
  }))
  await app.readSize(client, bot)
  await settle()
  expect(app.storedSizeOf(app.sizeKeyOf(bot))?.sizeBytes).toBe(7)

  const empty: SizeTarget = { ...bot, homeWorktreeId: 'folder:c' }
  await app.readSize(computer(() => ({ sessions: [], issues: [] })).client, empty)
  await settle()
  expect(app.storedSizeOf(app.sizeKeyOf(empty))?.sizeBytes).toBeUndefined()
})

it('stores no more than a page can be handed, the newest first', async () => {
  const app = await launch()
  for (let i = 0; i < 400; i += 1) {
    app.noteSize(app.target(`s${i}`), {
      sizeBytes: 1_000_000 + i,
      sessionId: '0123456789abcdef0123456789abcdef0123',
      turn: 1_760_000_000_000,
      readAt: 1_760_000_000_000 + i
    })
  }
  await settle()
  const value = store.get('orca:sessionSizes') ?? ''
  expect(value.length).toBeLessThanOrEqual(16 * 1024)
  expect((JSON.parse(value) as unknown[][])[0]?.[1]).toBe(1_000_399)
})
