import { useCallback, useMemo, useState, type RefObject } from 'react'
import type { NativeSyntheticEvent } from 'react-native'
import type { OrcaMobileWebShellViewHandle } from '../../../modules/orca-mobile-web-shell/src'

const NONE = { index: 0, count: 0 }

export type ShellAttachments = {
  /** The composer image on show in the page's viewer; a count of 0 is none. */
  shown: { index: number; count: number }
  watch: () => void
  remove: (index: number, count: number) => void
}

/** The shell's hold on an older page's composer image viewer; see MobileWebShellAttachments. */
export function useShellAttachments(view: RefObject<OrcaMobileWebShellViewHandle | null>) {
  const [shown, setShown] = useState(NONE)
  const onAttachmentShown = useCallback(
    (event: NativeSyntheticEvent<{ index: number; count: number }>) => {
      const { index, count } = event.nativeEvent
      setShown(count > 0 ? { index, count } : NONE)
    },
    []
  )
  const watch = useCallback(() => {
    // A document just painted shows no viewer yet, whatever the one before it did.
    setShown(NONE)
    void view.current?.watchAttachments?.()?.catch(() => {})
  }, [view])
  const remove = useCallback(
    (index: number, count: number) => {
      void view.current?.removeAttachment?.(index, count)?.catch(() => {})
    },
    [view]
  )
  const attachments = useMemo<ShellAttachments>(
    () => ({ shown, watch, remove }),
    [shown, watch, remove]
  )
  return { onAttachmentShown, attachments }
}
