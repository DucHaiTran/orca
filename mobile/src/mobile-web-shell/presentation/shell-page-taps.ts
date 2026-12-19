import { useCallback, useMemo, useRef } from 'react'
import type { GestureResponderEvent } from 'react-native'

/** The last touch on the page: where it landed and when it began and lifted (null: still down). */
export type ShellPageTap = { y: number; startAt: number; endAt: number | null }

/** Watches touches on the page's document; the shell sees them as they reach the WebView. */
export function useShellPageTaps(): {
  handlers: {
    onTouchStart: (event: GestureResponderEvent) => void
    onTouchEnd: () => void
    onTouchCancel: () => void
  }
  read: () => ShellPageTap | null
} {
  const last = useRef<ShellPageTap | null>(null)
  const onTouchStart = useCallback((event: GestureResponderEvent) => {
    last.current = { y: event.nativeEvent.pageY, startAt: Date.now(), endAt: null }
  }, [])
  const onTouchEnd = useCallback(() => {
    if (last.current && last.current.endAt === null) {
      last.current = { ...last.current, endAt: Date.now() }
    }
  }, [])
  const read = useCallback(() => last.current, [])
  return useMemo(
    () => ({ handlers: { onTouchStart, onTouchEnd, onTouchCancel: onTouchEnd }, read }),
    [onTouchStart, onTouchEnd, read]
  )
}

/**
 * Whether the page took Back for its image viewer: a quick tap in the chat's content opens it,
 * while a bar tap opens a menu, a held press a message menu, and a composer tap a sheet.
 */
export function tapOpensViewer(
  tap: ShellPageTap | null,
  now: number,
  content: { top: number; bottom: number }
): boolean {
  return (
    tap !== null &&
    tap.endAt !== null &&
    now - tap.startAt < 2000 &&
    tap.endAt - tap.startAt < 400 &&
    tap.y > content.top &&
    tap.y < content.bottom
  )
}
