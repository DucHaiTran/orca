import { useEffect, useEffectEvent, useRef } from 'react'
import type { NativeChatMessage } from '../../../../../../src/shared/native-chat/native-chat-types'
import type { MobileSessionItemNavigation } from '../../../mobile-session-item-target'
import type { OlderPagePhase } from '../ingestion/use-mobile-older-page-loader'
import type { MobileNativeChatRowKeys } from '../projection/mobile-native-chat-row-keys'
import type { MobileNativeChatTailFollow } from './use-mobile-native-chat-tail-follow'

export type MobileNativeChatItemJump = {
  rowKey: string
  beforeScroll: () => void
  complete: () => void
}

const LINK_REACH = { pages: 8, ms: 15_000 }
const ANY_AGE_REACH = { pages: 60, ms: 60_000 }

// A link searches a bounded history window; only a real row scroll changes follow intent.
export function useMobileNativeChatItemNavigation(args: {
  navigation?: MobileSessionItemNavigation | null
  rows: readonly NativeChatMessage[]
  rowKeys: MobileNativeChatRowKeys
  ready: boolean
  hasMore?: boolean
  olderPages: OlderPagePhase
  loadEarlier: () => void
  tail: MobileNativeChatTailFollow
}): MobileNativeChatItemJump | undefined {
  const { navigation, rows, rowKeys, ready, hasMore, olderPages, loadEarlier, tail } = args
  const target = navigation?.target
  const reach = navigation?.anyAge ? ANY_AGE_REACH : LINK_REACH
  const attempt = useRef<{ target: typeof target; pages: number; head?: string } | null>(null)
  const missing = useEffectEvent(() => {
    navigation?.complete('missing')
  })
  useEffect(() => {
    if (!target) {
      return
    }
    attempt.current = { target, pages: 0 }
    const timer = setTimeout(() => missing(), reach.ms)
    return () => {
      clearTimeout(timer)
      navigation?.complete('aborted')
    }
  }, [reach.ms, target])
  const row = target ? rows.find((row) => row.id === target.itemId) : undefined
  useEffect(() => {
    if (!navigation || !ready) {
      return
    }
    if (navigation.pendingPrompt) {
      navigation.complete('landed')
      return
    }
    if (row || olderPages === 'loading') {
      return
    }
    const search = attempt.current
    const head = rows[0]?.id ?? ''
    if (
      !hasMore ||
      olderPages !== 'idle' ||
      !search ||
      search.pages >= reach.pages ||
      search.head === head
    ) {
      missing()
      return
    }
    search.head = head
    search.pages += 1
    loadEarlier()
  }, [navigation, ready, row, rows, hasMore, olderPages, loadEarlier, reach.pages])
  return navigation && ready && !navigation.pendingPrompt && row
    ? {
        rowKey: rowKeys.keyOf(row),
        beforeScroll: tail.beginUserScroll,
        complete: () => navigation.complete('landed')
      }
    : undefined
}
