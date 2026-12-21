import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { HostInstance } from 'react-native'
import { triggerMediumImpact, triggerSelection } from '../../../../platform/haptics/haptics'
import { attachDragReorderTouchScrollLock } from '../../../../components/reorder/drag-reorder-scroll-lock'
import { KEY_PAD_PAGE_KEYS, type TerminalKeyPadPage } from '../../../key-input/terminal-key-pad'
import { moveKeyPadKey } from '../../../key-input/terminal-key-pad-arrange'
import { fixedKeyPadPageKeyIds } from '../../../key-input/terminal-key-pad-fixed-order'
import { updateTerminalKeyPadPages } from '../../../key-input/terminal-key-pad'
import { keyPadDropIndex } from './key-pad-geometry'
import type { KeyPadLift } from './KeyPadPageGrid'

// How far a held key moves before letting go of it is a drop and not a request to change it.
const DRAG_SLOP = 8
// A held key this close to the pad's side, for this long, turns the page.
const EDGE_TURN_PX = 28
const EDGE_TURN_MS = 450

function pageKeyIds(page: TerminalKeyPadPage): string[] {
  return page.kind === 'fixed' ? fixedKeyPadPageKeyIds(page) : page.keyIds
}

/** A held key follows the finger, turns the page at the pad's sides and drops on a slot. */
export function useKeyPadDrag({
  pages,
  pageWidth,
  keyHeight,
  shownIndex,
  regionRef,
  pagesRef,
  showPage,
  onEditKey
}: {
  pages: readonly TerminalKeyPadPage[]
  pageWidth: number
  keyHeight: number
  shownIndex: number
  regionRef: RefObject<HostInstance | null>
  pagesRef: RefObject<HostInstance | null>
  showPage: (index: number) => void
  /** A hold let go without moving: change the key. */
  onEditKey: (pageId: string, keyId: string) => void
}) {
  // The user's key under a held finger. The ref answers touches that land before the next render.
  const [lift, setLift] = useState<KeyPadLift | null>(null)
  const liftRef = useRef<KeyPadLift | null>(null)
  const fingerRef = useRef<{ x: number; y: number } | null>(null)
  const putLift = useCallback((next: KeyPadLift | null) => {
    liftRef.current = next
    setLift(next)
  }, [])
  useEffect(
    () => attachDragReorderTouchScrollLock(regionRef, () => liftRef.current !== null),
    [regionRef]
  )
  // The pad's left and right on screen, read when a key is held.
  const boundsRef = useRef<{ left: number; right: number } | null>(null)
  const turnRef = useRef<{ by: -1 | 1; timer: ReturnType<typeof setTimeout> } | null>(null)
  const shownIndexRef = useRef(shownIndex)
  shownIndexRef.current = shownIndex
  const stopTurn = () => {
    if (turnRef.current) {
      clearTimeout(turnRef.current.timer)
      turnRef.current = null
    }
  }
  useEffect(() => stopTurn, [])

  const holdKey = (page: TerminalKeyPadPage, keyId: string) => {
    triggerMediumImpact()
    // Assistive tech asks for a long press with no finger to follow.
    if (!fingerRef.current) {
      if (page.kind === 'keys') {
        onEditKey(page.id, keyId)
      }
      return
    }
    boundsRef.current = null
    pagesRef.current?.measureInWindow((x, _y, width) => {
      boundsRef.current = { left: x, right: x + width }
    })
    const from = pageKeyIds(page).indexOf(keyId)
    putLift({
      page,
      keyId,
      from,
      toPageId: page.id,
      over: from,
      dx: 0,
      dy: 0,
      shift: 0,
      dragged: false
    })
  }
  /** The slot under the finger on the page the key is over, or -1 where it can't go. */
  const dropIndexFor = (held: KeyPadLift, toPageId: string, dx: number, dy: number) => {
    const target = pages.find((page) => page.id === toPageId)
    if (!target || target.kind !== held.page.kind) {
      return -1
    }
    const ids = pageKeyIds(target)
    const sameKeys = toPageId === held.page.id
    if (!sameKeys && ids.length >= KEY_PAD_PAGE_KEYS) {
      return -1
    }
    return keyPadDropIndex({
      from: held.from,
      dx,
      dy,
      pageWidth,
      keyHeight,
      keyCount: sameKeys ? ids.length : ids.length + 1
    })
  }
  const turnPage = (by: -1 | 1) => {
    turnRef.current = null
    const held = liftRef.current
    const sourceIndex = pages.findIndex((page) => page.id === held?.page.id)
    const next = shownIndexRef.current + by
    if (!held || sourceIndex === -1 || next < 0 || next >= pages.length) {
      return
    }
    const toPage = pages[next]
    triggerSelection()
    showPage(next)
    shownIndexRef.current = next
    putLift({
      ...held,
      toPageId: toPage.id,
      shift: (next - sourceIndex) * pageWidth,
      over: dropIndexFor(held, toPage.id, held.dx, held.dy)
    })
    // Still at the side: keep turning.
    turnRef.current = { by, timer: setTimeout(() => turnPage(by), EDGE_TURN_MS) }
  }
  const dragTo = (x: number, y: number) => {
    const held = liftRef.current
    const start = fingerRef.current
    if (!held || !start) {
      return
    }
    const dx = x - start.x
    const dy = y - start.y
    const over = dropIndexFor(held, held.toPageId, dx, dy)
    if (over !== held.over) {
      triggerSelection()
    }
    const dragged = held.dragged || Math.hypot(dx, dy) > DRAG_SLOP
    putLift({ ...held, dx, dy, over, dragged })
    // The fixed keys stay on their page; the user's can be carried to another.
    const bounds = boundsRef.current
    const by =
      dragged && held.page.kind === 'keys' && bounds
        ? x < bounds.left + EDGE_TURN_PX
          ? -1
          : x > bounds.right - EDGE_TURN_PX
            ? 1
            : null
        : null
    if (by === null) {
      stopTurn()
    } else if (turnRef.current?.by !== by) {
      stopTurn()
      turnRef.current = { by, timer: setTimeout(() => turnPage(by), EDGE_TURN_MS) }
    }
  }
  const drop = () => {
    const held = liftRef.current
    stopTurn()
    if (!held) {
      return
    }
    putLift(null)
    if (!held.dragged) {
      if (held.page.kind === 'keys') {
        onEditKey(held.page.id, held.keyId)
      }
    } else if (held.over >= 0 && (held.toPageId !== held.page.id || held.over !== held.from)) {
      void updateTerminalKeyPadPages(
        moveKeyPadKey(held.page.id, held.keyId, held.toPageId, held.over)
      ).catch(() => {})
    }
  }
  return { lift, liftRef, fingerRef, putLift, stopTurn, holdKey, dragTo, drop }
}
