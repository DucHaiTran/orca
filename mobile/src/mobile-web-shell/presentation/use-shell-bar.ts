import { useCallback, useMemo, useRef, useState, type RefCallback } from 'react'
import type { NativeSyntheticEvent } from 'react-native'
import type { OrcaMobileWebShellViewHandle } from '../../../modules/orca-mobile-web-shell/src'
import { useShellPageTaps } from './shell-page-taps'
import { useShellAttachments } from './use-shell-attachments'
import { readShellBarSlot, sameShellBarSlot, type ShellBarSlot } from './shell-bar-slot'

export type ShellBar = {
  slot: ShellBarSlot
  /** Reports the bar's free place from now on; see MobileWebShellBarRoom. */
  watch: (y: number, backX: number, rightX: number, step: number) => void
  stop: () => void
}

/** The shell's hold on the page's top bar and image viewer, for what it draws over them. */
export function useShellBar(bridgeViewRef: RefCallback<OrcaMobileWebShellViewHandle>) {
  const view = useRef<OrcaMobileWebShellViewHandle | null>(null)
  const [slot, setSlot] = useState<ShellBarSlot>({ kind: 'unknown' })
  const bindView = useCallback(
    (handle: OrcaMobileWebShellViewHandle | null) => {
      view.current = handle
      bridgeViewRef(handle)
    },
    [bridgeViewRef]
  )
  const onBarSlot = useCallback(
    (
      event: NativeSyntheticEvent<{
        x: number
        opacity?: number
        tappable?: boolean
        moved?: number
      }>
    ) => {
      const next = readShellBarSlot(event.nativeEvent)
      setSlot((held) => (sameShellBarSlot(held, next) ? held : next))
    },
    []
  )
  // A view that is going away has no page left to move.
  const watch = useCallback<ShellBar['watch']>((y, backX, rightX, step) => {
    void view.current?.watchBar?.(y, backX, rightX, step)?.catch(() => {})
  }, [])
  const stop = useCallback(() => {
    void view.current?.stopBarWatch?.()?.catch(() => {})
  }, [])
  const bar = useMemo<ShellBar>(() => ({ slot, watch, stop }), [slot, watch, stop])
  const { onAttachmentShown, attachments } = useShellAttachments(view)
  const viewProps = { ref: bindView, onBarSlot, onAttachmentShown }
  const { handlers: touches, read: readTap } = useShellPageTaps()
  return { viewProps, touches, controls: { bar, attachments, readTap } }
}
