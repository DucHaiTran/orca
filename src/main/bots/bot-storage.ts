import { stat } from 'node:fs/promises'
import type { AiVaultSession } from '../../shared/ai-vault/contracts/ai-vault-types'
import type { Bot } from '../../shared/bot-types'
import type { BotStorage } from '../../shared/bots/bot-storage'
import { isOrcaJournalSessionPath } from '../../shared/ai-vault/session-display/orca-journal-session-path'
import { chatTranscriptRefs } from '../ai-vault/session-details/chat-transcript-refs'
import { getStructuredAgentSessionHost } from '../native-chat/agent-session-wire/host/structured-agent-session-registry'
import { resolveSessionFilePath } from '../native-chat/session-file-resolver'
import type { OrcaRuntimeService } from '../runtime/orca-runtime'
import { readBotChatBase, runtimeBotChatTreeHost, type BotChatTreeHost } from './bot-chat-tree-host'
import { orderedBaseChats } from './bot-chat-tree-base'
import { partitionWorkerChats } from './bot-workspace-origin-chats'
import { measureFolderFiles } from './bot-storage-files'

const KEPT_MS = 30_000

type Transcript = { path: string; bytes: number }
/** Null when this host has no transcript for the session. */
type ReadTranscripts = (sessionId: string) => Promise<readonly Transcript[] | null>

export type BotWorkerSessions = {
  /** Each worker's chat, with every session its conversation went through. */
  sessions: ReadonlyMap<string, readonly string[]>
  /** Workers in a terminal or on another computer, which name no session here. */
  elsewhere: number
}

/** The sessions the bot's Dispatches started. One reused by a later Dispatch counts once, one another
 *  agent started first is not the bot's, and a chat of the bot's own stays a chat. */
export async function readBotWorkerSessions(
  host: BotChatTreeHost,
  bot: Bot
): Promise<BotWorkerSessions> {
  const { store, build } = await readBotChatBase(host, bot)
  const dispatches = build.placement.dispatches()
  const placed = dispatches.flatMap((dispatch) =>
    dispatch.chatId ? [{ dispatch, chatId: dispatch.chatId }] : []
  )
  const chats = orderedBaseChats(build.chats.values())
  const own = new Set(partitionWorkerChats(chats, placed, build).shown.map((chat) => chat.chatId))
  const sessions = new Map<string, string[]>()
  let elsewhere = 0
  for (const { workerSessionId, reassigned } of dispatches) {
    if (!workerSessionId) {
      elsewhere += 1
      continue
    }
    const root = build.rootOf(workerSessionId)
    if (!reassigned && !own.has(root) && !host.chatDeleted?.(workerSessionId)) {
      sessions.set(root, [root])
    }
  }
  for (const { sessionId } of sessions.size > 0 ? (store?.listRecords() ?? []) : []) {
    const lineage = sessions.get(build.rootOf(sessionId))
    if (lineage && !lineage.includes(sessionId)) {
      lineage.push(sessionId)
    }
  }
  return { sessions, elsewhere }
}

export async function measureBotWorkers(
  { sessions, elsewhere }: BotWorkerSessions,
  readTranscripts: ReadTranscripts
): Promise<{ workers: NonNullable<BotStorage['workers']>; paths: ReadonlySet<string> }> {
  const paths = new Set<string>()
  let bytes = 0
  let unsized = elsewhere
  for (const lineage of sessions.values()) {
    let sized = false
    for (const sessionId of lineage) {
      for (const transcript of (await readTranscripts(sessionId)) ?? []) {
        sized = true
        if (!paths.has(transcript.path)) {
          paths.add(transcript.path)
          bytes += transcript.bytes
        }
      }
    }
    unsized += sized ? 0 : 1
  }
  return { workers: { count: sessions.size + elsewhere, bytes, unsized }, paths }
}

/** The home's transcript files but its workers', each once. The list also names every chat Orca's own
 *  database holds, whether or not it has a file, and those keep nothing in the bot's transcripts. */
export function measureBotChats(
  listed: readonly Pick<AiVaultSession, 'filePath' | 'sizeBytes'>[],
  workerPaths: ReadonlySet<string>
): NonNullable<BotStorage['chats']> {
  const sizes = new Map(
    listed.flatMap(({ filePath, sizeBytes }) =>
      workerPaths.has(filePath) || isOrcaJournalSessionPath(filePath)
        ? []
        : [[filePath, sizeBytes ?? 0] as const]
    )
  )
  return { count: sizes.size, bytes: [...sizes.values()].reduce((sum, size) => sum + size, 0) }
}

const sessionTranscripts: ReadTranscripts = async (sessionId) => {
  const refs = await chatTranscriptRefs(sessionId, getStructuredAgentSessionHost())
  const found = await Promise.all(
    refs.map(async (ref) => {
      const path = await resolveSessionFilePath(
        ref.agent,
        ref.sessionId,
        ref.cwd ? { cwd: ref.cwd } : {}
      ).catch(() => null)
      const size = path
        ? await stat(path).then(
            (stats) => stats.size,
            () => null
          )
        : null
      return path && size !== null ? [{ path, bytes: size }] : []
    })
  )
  const transcripts = found.flat()
  return transcripts.length > 0 ? transcripts : null
}

async function measure(runtime: OrcaRuntimeService, bot: Bot): Promise<BotStorage> {
  const home = runtime
    .listFolderWorkspaces()
    .find((folder) => folder.id === bot.folderWorkspaceId)?.folderPath
  const unread = (part: string) => (error: unknown) => {
    console.warn(`[bots] could not measure a bot's ${part}:`, error)
    return null
  }
  const [workers, listed] = await Promise.all([
    readBotWorkerSessions(runtimeBotChatTreeHost(runtime), bot)
      .then((sessions) => measureBotWorkers(sessions, sessionTranscripts))
      .catch(unread('workers')),
    home
      ? runtime
          .listAiVaultSessions({ scopePaths: [home], scopeOnly: true, unlimited: true })
          .then((result) => result.sessions)
          .catch(unread('chats'))
      : null
  ])
  const transcriptPaths = new Set([
    ...(workers?.paths ?? []),
    ...(listed ?? []).map((session) => session.filePath)
  ])
  return {
    // Without the workers, the home's total would count theirs as the bot's chats.
    chats: listed && workers ? measureBotChats(listed, workers.paths) : null,
    workers: workers?.workers ?? null,
    files: home ? await measureFolderFiles(home, transcriptPaths) : null
  }
}

const kept = new WeakMap<
  OrcaRuntimeService,
  Map<string, { at: number; read: Promise<BotStorage> }>
>()

/** Several menus and rows asking at once share one read. */
export function readBotStorage(runtime: OrcaRuntimeService, bot: Bot): Promise<BotStorage> {
  const reads = kept.get(runtime) ?? new Map()
  kept.set(runtime, reads)
  const known = reads.get(bot.id)
  if (known && Date.now() - known.at < KEPT_MS) {
    return known.read
  }
  const read = measure(runtime, bot)
  reads.set(bot.id, { at: Date.now(), read })
  return read
}
