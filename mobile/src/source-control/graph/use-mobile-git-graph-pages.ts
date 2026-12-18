import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { FlatList } from 'react-native'
import type { GitHistoryItemViewModel } from '../../../../src/shared/git/history/git-history-graph'
import type { Translate } from '../../i18n/mobile-i18n'
import type { ConnectionState } from '../../transport/connection/connection-state'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import {
  fetchMobileGitGraphPage,
  type MobileGitGraphPages,
  type MobileGitGraphRefs
} from './mobile-git-graph-model'

// Revealing an old commit pages through history; stop before a huge repo makes the phone hang.
const MAX_REVEAL_PAGES = 40

/** The graph's pages: first page on connect or reload, more on scroll, and paging to reveal a commit. */
export function useMobileGitGraphPages({
  client,
  connState,
  worktreeId,
  showToast,
  t,
  listRef,
  refs
}: {
  client: RpcClient | null
  connState: ConnectionState
  worktreeId: string
  showToast: (message: string) => void
  t: Translate
  listRef: RefObject<FlatList<GitHistoryItemViewModel> | null>
  /** Null while the branch list that picks the refs is still loading. */
  refs: MobileGitGraphRefs | null
}) {
  const [pages, setPages] = useState<MobileGitGraphPages | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [moreState, setMoreState] = useState<'idle' | 'loading' | 'error'>('idle')
  const [pulling, setPulling] = useState(false)
  const [reloadNonce, setReloadNonce] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const pagesRef = useRef<MobileGitGraphPages | null>(null)
  const loading = useRef<Promise<MobileGitGraphPages | null> | null>(null)
  const generation = useRef(0)
  const refsRef = useRef(refs)
  refsRef.current = refs
  const refsKey = refs === null ? null : refs === 'all' ? 'all' : refs.join('\n')
  const loadedRefsKey = useRef(refsKey)

  const setLoaded = useCallback((next: MobileGitGraphPages | null) => {
    pagesRef.current = next
    setPages(next)
  }, [])

  // First page; reloads keep rows visible until the fresh page lands.
  useEffect(() => {
    if (!client || connState !== 'connected' || refsRef.current === null) {
      return
    }
    const current = ++generation.current
    loading.current = null
    // Another branch filter is another history: drop the old rows rather than page onto them.
    if (loadedRefsKey.current !== refsKey) {
      loadedRefsKey.current = refsKey
      setLoaded(null)
    }
    void fetchMobileGitGraphPage(client, worktreeId, null, refsRef.current).then(
      (first) => {
        if (generation.current !== current) {
          return
        }
        setError(null)
        setPulling(false)
        setMoreState('idle')
        setNowMs(Date.now())
        setLoaded(first)
        setSelectedId((prev) => prev ?? first.currentRef?.revision ?? first.items[0]?.id ?? null)
      },
      (err: unknown) => {
        if (generation.current === current) {
          setPulling(false)
          setError(err instanceof Error ? err.message : String(err))
        }
      }
    )
  }, [client, connState, refsKey, reloadNonce, setLoaded, worktreeId])

  const loadMore = useCallback((): Promise<MobileGitGraphPages | null> => {
    const previous = pagesRef.current
    if (!client || connState !== 'connected' || !previous?.hasMore || refsRef.current === null) {
      return Promise.resolve(previous)
    }
    if (loading.current) {
      return loading.current
    }
    const current = generation.current
    setMoreState('loading')
    const pending = fetchMobileGitGraphPage(client, worktreeId, previous, refsRef.current).then(
      (next) => {
        if (generation.current !== current) {
          return pagesRef.current
        }
        setMoreState('idle')
        setLoaded(next)
        return next
      },
      () => {
        if (generation.current === current) {
          setMoreState('error')
        }
        return pagesRef.current
      }
    )
    loading.current = pending
    void pending.finally(() => {
      if (loading.current === pending) {
        loading.current = null
      }
    })
    return pending
  }, [client, connState, setLoaded, worktreeId])

  const reveal = useCallback(
    async (id: string | null | undefined): Promise<boolean> => {
      if (!id) {
        return false
      }
      let current = pagesRef.current
      let rounds = 0
      while (current && !current.items.some((item) => item.id === id) && current.hasMore) {
        if (rounds++ >= MAX_REVEAL_PAGES) {
          break
        }
        const before = current.items.length
        current = await loadMore()
        if (!current || current.items.length === before) {
          break
        }
      }
      const index = current?.items.findIndex((item) => item.id === id) ?? -1
      if (index === -1) {
        showToast(
          t('sourceControl.gitGraph.notLoaded', 'That commit is not in the loaded history.')
        )
        return false
      }
      setSelectedId(id)
      // The list renders the new rows on the next frame.
      requestAnimationFrame(() =>
        listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.4 })
      )
      return true
    },
    [loadMore, showToast, t]
  )

  const reloadPages = useCallback(() => setReloadNonce((n) => n + 1), [])

  return {
    pages,
    error,
    setError,
    moreState,
    setMoreState,
    pulling,
    setPulling,
    selectedId,
    setSelectedId,
    nowMs,
    loadMore,
    reveal,
    reloadPages
  }
}
