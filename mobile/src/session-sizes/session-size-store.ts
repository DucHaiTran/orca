import type { BotStorage } from '../../../src/shared/bots/bot-storage'
import { hostColorHash } from '../../../src/shared/host-colors/host-color-palette'
import { PAGE_STORAGE_MAX_VALUE_CHARS } from '../mobile-web-shell/page-storage/page-storage-keys'
import {
  persistMirrored,
  readMirroredKeyOrStore,
  subscribeMirroredKey
} from '../storage/mirrored-storage-keys'

// Kept on the phone, so a list opens with its sizes and an offline computer's rows keep their last ones.
export const SESSION_SIZES_STORAGE_KEY = 'orca:sessionSizes'

/** A session or a bot with something stored on its computer. */
export type SizeTarget =
  | { kind: 'session'; hostId: string; paneKey: string }
  | { kind: 'bot'; hostId: string; homeWorktreeId: string; path?: string }

export type StoredSize = {
  /** A bot's is its chats alone. Absent where the computer has no transcript, or did not say. */
  sizeBytes?: number
  /** What a bot keeps, part by part; absent from an older computer. */
  bot?: BotStorage
  /** The agent's own session id. */
  sessionId?: string
  /** When the turn it was read in began; 0 where the reader did not know. */
  turn: number
  readAt: number
}

type StoredRow = [
  key: string,
  size: number,
  sessionId: string,
  turn: number,
  readAt: number,
  bot?: (number | null)[]
]

/** Three pairs and the workers' unsized count, nulls for a part not read. */
function packBot({ chats, workers, files }: BotStorage): (number | null)[] {
  return [chats, workers, files]
    .flatMap((part) => [part?.count ?? null, part?.bytes ?? null])
    .concat(workers?.unsized ?? null)
}

function unpackBot(packed: unknown): BotStorage | undefined {
  if (!Array.isArray(packed) || packed.length !== 7) {
    return undefined
  }
  const [chats, workers, files] = [0, 2, 4].map((at) => {
    const [count, bytes]: unknown[] = packed.slice(at, at + 2)
    return typeof count === 'number' && typeof bytes === 'number' ? { count, bytes } : null
  })
  const unsized: unknown = packed[6]
  return {
    chats: chats ?? null,
    workers: workers ? { ...workers, unsized: typeof unsized === 'number' ? unsized : 0 } : null,
    files: files ?? null
  }
}

const SAVE_AFTER_MS = 1000
const sizes = new Map<string, StoredSize>()
const listeners = new Set<() => void>()
const readStored = () => readMirroredKeyOrStore(SESSION_SIZES_STORAGE_KEY)
let loading: Promise<void> | null = null
let saving: ReturnType<typeof setTimeout> | null = null

/** Short, since a page is handed at most 16K for the whole value. */
export function sizeKeyOf(target: SizeTarget): string {
  const id = target.kind === 'bot' ? target.homeWorktreeId : target.paneKey
  return hostColorHash([target.kind, target.hostId, id].join('\0')).toString(36)
}

export function notifySizes(): void {
  for (const listener of listeners) {
    listener()
  }
}

function parse(raw: string | null): StoredRow[] {
  try {
    const rows: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(rows)
      ? rows.filter(
          (row): row is StoredRow =>
            Array.isArray(row) &&
            typeof row[0] === 'string' &&
            typeof row[1] === 'number' &&
            typeof row[2] === 'string' &&
            typeof row[3] === 'number' &&
            typeof row[4] === 'number'
        )
      : []
  } catch {
    return []
  }
}

/** Takes in what the app or a page read, unless this side has read the same session since. */
function adopt(raw: string | null): void {
  let changed = false
  for (const [key, sizeBytes, sessionId, turn, readAt, packed] of parse(raw)) {
    if ((sizes.get(key)?.readAt ?? 0) < readAt) {
      const bot = unpackBot(packed)
      sizes.set(key, {
        ...(sizeBytes > 0 ? { sizeBytes } : {}),
        ...(sessionId ? { sessionId } : {}),
        ...(bot ? { bot } : {}),
        turn,
        readAt
      })
      changed = true
    }
  }
  if (changed) {
    notifySizes()
  }
}

subscribeMirroredKey(SESSION_SIZES_STORAGE_KEY, adopt)

export const adoptStoredSizes = (): Promise<void> => readStored().then(adopt, () => {})

/** The newest reads that fit what a page can be handed. */
function storedValue(): string {
  const rows = [...sizes]
    .sort(([, a], [, b]) => b.readAt - a.readAt)
    .map(([key, { sizeBytes = 0, sessionId = '', turn, readAt, bot }]) => {
      const row: StoredRow = [key, sizeBytes, sessionId, turn, readAt]
      return JSON.stringify(bot ? [...row, packBot(bot)] : row)
    })
  const kept: string[] = []
  let length = 2
  for (const row of rows) {
    length += row.length + 1
    if (length > PAGE_STORAGE_MAX_VALUE_CHARS) {
      break
    }
    kept.push(row)
  }
  return `[${kept.join(',')}]`
}

function saveSoon(): void {
  saving ??= setTimeout(() => {
    saving = null
    void adoptStoredSizes()
      .then(() => persistMirrored(SESSION_SIZES_STORAGE_KEY, storedValue()))
      .catch((error: unknown) => console.warn('Session sizes could not be saved', error))
  }, SAVE_AFTER_MS)
}

export function noteSize(target: SizeTarget, size: StoredSize): void {
  sizes.set(sizeKeyOf(target), size)
  notifySizes()
  saveSoon()
}

export const storedSizeOf = (key: string): StoredSize | undefined => sizes.get(key)

/** Resolves once what the phone kept has been read, so nothing it holds is asked for again. */
export function sizesLoaded(): Promise<void> {
  loading ??= adoptStoredSizes()
  return loading
}

export function subscribeSizes(listener: () => void): () => void {
  void sizesLoaded()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
