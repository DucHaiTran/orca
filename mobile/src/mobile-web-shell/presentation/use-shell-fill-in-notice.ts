import { useEffect, useRef, useState } from 'react'
import {
  clearShellFillIns,
  fillInIsYellow,
  noteShellFillIns,
  type ShellFillIn
} from './shell-fill-ins'

const NOTICE_MS = 6_000

/** Notes what the shell adds to this page, and returns for a moment what yellow can't mark on first sight. */
export function useShellFillInNotice({
  hostId,
  build,
  pageHasOwn,
  seen
}: {
  hostId: string
  /** The page's own build. */
  build: string
  /** The page draws its own Recent, so it is a current one. */
  pageHasOwn: boolean
  seen: readonly ShellFillIn[]
}): readonly ShellFillIn[] | null {
  const [told, setTold] = useState<readonly ShellFillIn[] | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const seenKey = seen.join()
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    if (pageHasOwn) {
      void clearShellFillIns(hostId, build)
    }
  }, [hostId, build, pageHasOwn])
  useEffect(() => {
    if (!seenKey) {
      return
    }
    let live = true
    void noteShellFillIns(hostId, build, seenKey.split(',') as ShellFillIn[]).then((fresh) => {
      const untinted = fresh.filter((fillIn) => !fillInIsYellow(fillIn))
      if (!live || untinted.length === 0) {
        return
      }
      setTold(untinted)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setTold(null), NOTICE_MS)
    })
    return () => {
      live = false
    }
  }, [hostId, build, seenKey])
  return told
}
