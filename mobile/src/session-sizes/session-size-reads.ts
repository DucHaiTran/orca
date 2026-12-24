import * as z from 'zod'
import { chatPaneKeySessionId } from '../../../src/shared/agent-session/view/chat-pane-address'
import type { BotStorage } from '../../../src/shared/bots/bot-storage'
import { isAiVaultAgent } from '../../../src/shared/ai-vault/contracts/ai-vault-types'
import { sessionDetailsRead } from '../session/details/mobile-session-sheet-reads'
import { paneProviderSession, readPaneProviderSessions } from './pane-provider-sessions'
import type { RpcClient } from '../transport/rpc/rpc-client-contract'
import {
  notifySizes,
  noteSize,
  sizeKeyOf,
  sizesLoaded,
  storedSizeOf,
  type SizeTarget,
  type StoredSize
} from './session-size-store'

/** With no turn to tell a change by, a size is good this long. */
const UNKNOWN_TURN_MS = 10 * 60_000
/** A menu's size is this fresh at most: a long turn grows its transcript too. */
export const MENU_SIZE_MS = 60_000
const AT_ONCE = 3
const TABS_READ_MS = 15_000
const BOT_SCAN_LIMIT = 500

const reading = new Set<string>()
/** Failed reads, by when: an older host refuses each one, and is not asked again on every redraw. */
const failedAt = new Map<string, number>()
const queues = new WeakMap<RpcClient, { running: number; waiting: (() => Promise<void>)[] }>()
const tabReads = new WeakMap<RpcClient, { at: number; read: Promise<void> }>()

export const isReadingSize = (key: string): boolean => reading.has(key)

type Read = Pick<StoredSize, 'sizeBytes' | 'sessionId' | 'bot'>

function readTabs(client: RpcClient): Promise<void> {
  const known = tabReads.get(client)
  if (known && Date.now() - known.at < TABS_READ_MS) {
    return known.read
  }
  const read = readPaneProviderSessions(client).catch(() => {})
  tabReads.set(client, { at: Date.now(), read })
  return read
}

async function readSession(client: RpcClient, paneKey: string): Promise<Read | null> {
  const chatSessionId = chatPaneKeySessionId(paneKey)
  if (!chatSessionId) {
    // A pane can hold another session than the last time, after /clear or a new start.
    await readTabs(client)
  }
  const provider = chatSessionId ? undefined : paneProviderSession(paneKey)
  const args = chatSessionId
    ? { chatSessionId }
    : provider && isAiVaultAgent(provider.agent)
      ? {
          agent: provider.agent,
          sessionId: provider.id,
          ...(provider.transcriptPath ? { transcriptPath: provider.transcriptPath } : {})
        }
      : null
  if (!args) {
    return null
  }
  const details = sessionDetailsRead.interpret(await sessionDetailsRead.request(client, args))
  const sessionId = details.sessionId ?? provider?.id
  return {
    ...(sessionId ? { sessionId } : {}),
    ...(details.sizeBytes ? { sizeBytes: details.sizeBytes } : {})
  }
}

const countedSchema = z.object({ count: z.number(), bytes: z.number() })
const botStorageSchema = z.object({
  chats: countedSchema.nullable(),
  workers: countedSchema.extend({ unsized: z.number() }).nullable(),
  files: countedSchema.nullable()
}) satisfies z.ZodType<BotStorage>

/** A bot's size is its chats'; an older computer can only add up every transcript in its home. */
async function readBot(
  client: RpcClient,
  homeWorkspaceId: string,
  path: string
): Promise<Read | null> {
  const stored = await client.sendRequest('bots.storage', { homeWorkspaceId })
  const bot = stored.ok ? botStorageSchema.safeParse(stored.result).data : undefined
  if (bot) {
    return { bot, ...(bot.chats?.bytes ? { sizeBytes: bot.chats.bytes } : {}) }
  }
  const response = await client.sendRequest('aiVault.listSessions', {
    scopePaths: [path],
    scopeOnly: true,
    limit: BOT_SCAN_LIMIT
  })
  const listed = response.ok ? (response.result as { sessions?: unknown } | null)?.sessions : null
  if (!Array.isArray(listed)) {
    return null
  }
  const sizeBytes = (listed as unknown[]).reduce<number>((sum, session) => {
    const size = (session as { sizeBytes?: unknown } | null)?.sizeBytes
    return sum + (typeof size === 'number' && size > 0 ? size : 0)
  }, 0)
  return sizeBytes > 0 ? { sizeBytes } : {}
}

function enqueue(client: RpcClient, job: () => Promise<void>): void {
  const queue = queues.get(client) ?? { running: 0, waiting: [] }
  queues.set(client, queue)
  queue.waiting.push(job)
  const next = () => {
    const run = queue.running < AT_ONCE ? queue.waiting.shift() : undefined
    if (run) {
      queue.running += 1
      void run().finally(() => {
        queue.running -= 1
        next()
      })
    }
  }
  next()
}

function isFresh(key: string, turn: number, maxAgeMs: number | undefined): boolean {
  const known = storedSizeOf(key)
  const age = Date.now() - Math.max(known?.readAt ?? 0, failedAt.get(key) ?? 0)
  if (maxAgeMs !== undefined) {
    return age < maxAgeMs
  }
  return turn > 0 && known?.turn === turn ? true : age < (known && turn > 0 ? 0 : UNKNOWN_TURN_MS)
}

/** Asks the computer for a size once per turn, a few at a time. */
export async function readSize(
  client: RpcClient,
  target: SizeTarget,
  { turn = 0, maxAgeMs }: { turn?: number; maxAgeMs?: number } = {}
): Promise<void> {
  const key = sizeKeyOf(target)
  await sizesLoaded()
  const path = target.kind === 'bot' ? target.path : undefined
  if (reading.has(key) || isFresh(key, turn, maxAgeMs) || (target.kind === 'bot' && !path)) {
    return
  }
  reading.add(key)
  notifySizes()
  enqueue(client, async () => {
    const read = await (
      target.kind === 'bot'
        ? readBot(client, target.homeWorktreeId, path!)
        : readSession(client, target.paneKey)
    ).catch(() => null)
    reading.delete(key)
    if (read) {
      failedAt.delete(key)
      noteSize(target, {
        ...read,
        turn: turn || (storedSizeOf(key)?.turn ?? 0),
        readAt: Date.now()
      })
    } else {
      failedAt.set(key, Date.now())
      notifySizes()
    }
  })
}
