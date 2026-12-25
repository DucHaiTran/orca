import { useState, useSyncExternalStore } from 'react'
import { nearestTextSpot, type TextLine } from './nearest-text-spot'

/** Marks text to read: the page's own styles (mobile-web-app-page-styles.mjs) make it selectable by holding. */
export const READABLE_TEXT_PROPS = { dataSet: { readableText: '' } }

const AREA = '[data-readable-text]'
// Installed by the Android shell: taps the page at a point, so the system draws its own handles and Copy.
const HOLD_OBJECT = 'orcaShellTextHold'
// Moving a selection can clear it for an instant.
const CLEARED_MS = 250

const listeners = new Set<() => void>()
let selected = false
let clearing: ReturnType<typeof setTimeout> | undefined
let touched = false

function selectedArea(): Element | null {
  const selection = document.getSelection()
  if (!selection || selection.isCollapsed) {
    return null
  }
  const { anchorNode } = selection
  const from = anchorNode instanceof Element ? anchorNode : anchorNode?.parentElement
  return from?.closest(AREA) ?? null
}

function setSelected(next: boolean): void {
  clearTimeout(clearing)
  clearing = undefined
  if (next !== selected) {
    selected = next
    listeners.forEach((onChange) => onChange())
  }
}

function changed(): void {
  if (selectedArea()) {
    setSelected(true)
  } else if (selected) {
    clearing ??= setTimeout(() => setSelected(selectedArea() !== null), CLEARED_MS)
  }
}

/** The reader has text selected in a chat, which a redraw or a scroll of Orca's would take from them. */
export function messageTextIsSelected(): boolean {
  return selected
}

export function clearMessageTextSelection(): void {
  if (selected) {
    document.getSelection()?.removeAllRanges()
    setSelected(false)
  }
}

export function subscribeMessageTextSelection(onChange: () => void): () => void {
  listeners.add(onChange)
  return () => listeners.delete(onChange)
}

/** The value as it was when the reader began selecting, until they are done. */
export function useHeldWhileSelecting<Value>(value: Value): Value {
  const selecting = useSyncExternalStore(subscribeMessageTextSelection, messageTextIsSelected)
  const [held, setHeld] = useState(value)
  if (!selecting && held !== value) {
    setHeld(value)
  }
  return selecting ? held : value
}

if (typeof document !== 'undefined') {
  document.addEventListener('selectionchange', changed)
  document.addEventListener(
    'pointerdown',
    (event) => {
      touched = event.pointerType === 'touch'
    },
    { capture: true, passive: true }
  )
  // A tap on what can't be selected leaves the browser's selection in place. A scroll is no click.
  document.addEventListener(
    'click',
    (event) => {
      if (selected && touched && !hitsSelection(event.clientX, event.clientY)) {
        clearMessageTextSelection()
      }
    },
    { capture: true, passive: true }
  )
  document.addEventListener('selectstart', selectAllInArea)
}

function hitsSelection(x: number, y: number): boolean {
  const selection = document.getSelection()
  return (
    selection !== null &&
    selection.rangeCount > 0 &&
    [...selection.getRangeAt(0).getClientRects()].some(
      (rect) => x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
    )
  )
}

// The system's Select all starts at the page, whose ends can't be selected, and would come out empty.
function selectAllInArea(event: Event): void {
  const area = event.target === document.body ? selectedArea() : null
  if (!area) {
    return
  }
  event.preventDefault()
  document.getSelection()?.selectAllChildren(area)
  // A tap on selected text brings back the handles and Copy that a selection made here lacks.
  const spot = nearestTextSpot({ x: innerWidth / 2, y: innerHeight / 2 }, visibleLines(area))
  const shell: unknown = Reflect.get(window, HOLD_OBJECT)
  if (
    spot &&
    typeof shell === 'object' &&
    shell !== null &&
    'postMessage' in shell &&
    typeof shell.postMessage === 'function'
  ) {
    shell.postMessage(`tap,${spot.x},${spot.y}`)
  }
}

function visibleLines(area: Element): TextLine[] {
  const lines: TextLine[] = []
  const walker = document.createTreeWalker(area, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement
    if (!parent || !node.nodeValue?.trim() || getComputedStyle(parent).userSelect === 'none') {
      continue
    }
    range.selectNodeContents(node)
    const link = parent.closest('a[href],[role="link"]') !== null
    for (const rect of range.getClientRects()) {
      const y = rect.top + rect.height / 2
      // The tap must reach the text itself, not a bar, sheet or composer over it.
      const reaches = (x: number): boolean => {
        const hit = document.elementFromPoint(x, y)
        return hit !== null && (parent.contains(hit) || hit.contains(parent)) && area.contains(hit)
      }
      if (rect.width >= 4 && reaches(rect.left + 2) && reaches(rect.right - 2)) {
        lines.push({ left: rect.left, right: rect.right, y, link })
      }
    }
  }
  return lines
}
