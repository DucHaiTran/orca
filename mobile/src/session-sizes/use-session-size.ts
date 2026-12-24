import { useContext, useEffect, useSyncExternalStore } from 'react'
import { QueryClientContext, type QueryClient } from '@tanstack/react-query'
import { cachedHostWorktrees } from '../host-screen/catalog/host-list-queries'
import { useShellStorage } from '../platform/shell-storage/shell-storage'
import {
  useOptionalRpcClientContext,
  type RpcClientContextValue
} from '../transport/connection/rpc-client-context-contract'
import { useMobileTranslation } from '../i18n/use-mobile-translation'
import { sessionLineSize } from '../worktree/session-lines/session-line-meta'
import { reachesHost } from './reached-hosts'
import { isReadingSize, readSize } from './session-size-reads'
import {
  adoptStoredSizes,
  SESSION_SIZES_STORAGE_KEY,
  sizeKeyOf,
  storedSizeOf,
  subscribeSizes,
  type SizeTarget,
  type StoredSize
} from './session-size-store'

/** What to size, and when its agent's turn began: a new turn is what makes a kept size old. */
export type SizeWanted = { target: SizeTarget; turn?: number }

// The list that names a bot's folder can arrive after its row is drawn.
const FOLDER_RETRY_MS = 5000

/** Asks for one size if its computer is connected now; false while a bot's folder isn't known yet. */
function ask(
  ctx: RpcClientContextValue,
  queryClient: QueryClient | undefined,
  { target, turn }: SizeWanted,
  maxAgeMs: number | undefined
): boolean {
  const { hostId } = target
  if (!reachesHost(hostId)) {
    return true
  }
  const client = ctx.getAllClients().find((entry) => entry.hostId === hostId)?.client
  if (!client || ctx.getKnownState(hostId) !== 'connected') {
    return true
  }
  const found =
    target.kind === 'bot' && !target.path && queryClient
      ? cachedHostWorktrees(queryClient, hostId)?.find(
          (row) => row.worktreeId === target.homeWorktreeId
        )
      : undefined
  const sized = target.kind === 'bot' && found?.path ? { ...target, path: found.path } : target
  void readSize(client, sized, {
    ...(turn ? { turn } : {}),
    ...(maxAgeMs !== undefined ? { maxAgeMs } : {})
  })
  return sized.kind !== 'bot' || Boolean(sized.path)
}

/** Keeps these sizes read while mounted. It never connects to a computer itself. */
export function useSizeReads(wanted: readonly SizeWanted[], maxAgeMs?: number): void {
  const ctx = useOptionalRpcClientContext()
  const queryClient = useContext(QueryClientContext)
  // A string, so rows rebuilt by each list read don't ask again.
  const wantedJson = JSON.stringify(wanted)
  useEffect(() => {
    if (!ctx) {
      return
    }
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: `wanted` written out above.
    const list = JSON.parse(wantedJson) as SizeWanted[]
    let retry: ReturnType<typeof setTimeout> | null = null
    const askAll = (asked: readonly SizeWanted[]) => {
      const waiting = asked.filter((each) => !ask(ctx, queryClient, each, maxAgeMs))
      if (waiting.length > 0) {
        if (retry) {
          clearTimeout(retry)
        }
        retry = setTimeout(() => askAll(waiting), FOLDER_RETRY_MS)
      }
    }
    askAll(list)
    const stops = [...new Set(list.map(({ target }) => target.hostId))].map((hostId) =>
      ctx.subscribeHostState(hostId, (state) => {
        if (state === 'connected') {
          askAll(list.filter(({ target }) => target.hostId === hostId))
        }
      })
    )
    return () => {
      if (retry) {
        clearTimeout(retry)
      }
      stops.forEach((stop) => stop())
    }
  }, [ctx, queryClient, wantedJson, maxAgeMs])
}

/** The last known size and id, kept through a disconnect; `reading` while the computer is being asked. */
export function useStoredSize(target: SizeTarget | null): {
  size: StoredSize | undefined
  reading: boolean
} {
  const key = target ? sizeKeyOf(target) : ''
  const pushed = useShellStorage()?.[SESSION_SIZES_STORAGE_KEY]
  useEffect(() => {
    // In a page: the app read more, of computers the page can't reach.
    if (pushed !== undefined) {
      void adoptStoredSizes()
    }
  }, [pushed])
  const size = useSyncExternalStore(
    subscribeSizes,
    () => storedSizeOf(key),
    () => undefined
  )
  const reading = useSyncExternalStore(
    subscribeSizes,
    () => isReadingSize(key),
    () => false
  )
  return { size, reading }
}

/** A list row's size, read as the row shows and again each turn; '' while unknown. A bot's says it
 *  is its chats', since its menu lists more. */
export function useSizeText(target: SizeTarget | null, turn?: number): string {
  useSizeReads(target ? [{ target, ...(turn ? { turn } : {}) }] : [])
  const t = useMobileTranslation()
  const size = sessionLineSize(useStoredSize(target).size?.sizeBytes)
  return size && target?.kind === 'bot'
    ? t('session.size.botChats', '{{size}} chats', { size })
    : size
}
