import { useCallback, useMemo, useRef, useState, type RefCallback } from 'react'
import type { NativeSyntheticEvent } from 'react-native'
import type { OrcaMobileWebShellViewHandle } from '../../../modules/orca-mobile-web-shell/src'
import { readShellBarSlot, type ShellBarSlot } from './shell-bar-slot'

export type ShellBar = {
  slot: ShellBarSlot
  /** Reports the bar's free place from now on; see MobileWebShellBarRoom. */
  watch: (y: number, backX: number, rightX: number, step: number) => void
  /** Moves the page's button at a point aside; a negative x stops this and any watch. */
  makeRoom: (x: number, y: number, toX: number) => void
}

/** The shell's hold on the page's top bar, for the Recent button it draws there. */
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
  const onBarSlot = useCallback((event: NativeSyntheticEvent<{ x: number }>) => {
    const next = readShellBarSlot(event.nativeEvent.x)
    setSlot((held) =>
      held.kind === next.kind && (held.kind !== 'at' || next.kind !== 'at' || held.x === next.x)
        ? held
        : next
    )
  }, [])
  // A view that is going away has no page left to move.
  const watch = useCallback<ShellBar['watch']>((y, backX, rightX, step) => {
    void view.current?.watchBar?.(y, backX, rightX, step)?.catch(() => {})
  }, [])
  const makeRoom = useCallback<ShellBar['makeRoom']>((x, y, toX) => {
    void view.current?.makeBarRoom?.(x, y, toX)?.catch(() => {})
  }, [])
  const bar = useMemo<ShellBar>(() => ({ slot, watch, makeRoom }), [slot, watch, makeRoom])
  return { bindView, onBarSlot, bar }
}
