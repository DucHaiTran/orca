import { nearestTextSpot, type TextLine } from './nearest-text-spot'

/** Marks a message's drawn text, the area Select text opens for selection. */
export const MESSAGE_TEXT_TEST_ID = 'chat-message-text'

export const PRESSED_TEXT_SELECTION = true

// Installed by the Android shell: holds or taps the page at a point, so the system draws its own handles and Copy.
const HOLD_OBJECT = 'orcaShellTextHold'
const AREA = `[data-testid="${MESSAGE_TEXT_TEST_ID}"]`
const SELECTING = 'data-orca-selecting-text'
// A row's text is unselectable so that holding it opens the menu; only the chosen message opens up.
const STYLE =
  `html[${SELECTING}] body *{-webkit-user-select:none!important;user-select:none!important}` +
  `html[${SELECTING}] body [${SELECTING}],html[${SELECTING}] body [${SELECTING}] *` +
  '{-webkit-user-select:text!important;user-select:text!important}' +
  `html[${SELECTING}] body [${SELECTING}] :is(button,[role="button"],[role="button"] *,button *)` +
  '{-webkit-user-select:none!important;user-select:none!important}'
// The actions sheet is still leaving the page for a few frames after it closes.
const UNCOVER_FRAMES = 30
// Past the system's long press (at most 1.5 s in Android's settings) nothing more is coming.
const HOLD_WAIT_MS = 2000
// Moving a selection can clear it for an instant.
const CLEARED_MS = 250
const LETTER_REACH = 12

type Press = { target: Element; x: number; y: number }

let lastPress: Press | null = null
let remembered: { area: Element; from: Element; x: number; dy: number } | null = null
let endCurrent: (() => void) | null = null
let currentArea: Element | null = null
let holdMissed: ReturnType<typeof setTimeout> | undefined

function notePress(event: MouseEvent): void {
  if (event.target instanceof Element) {
    lastPress = { target: event.target, x: event.clientX, y: event.clientY }
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', notePress, { capture: true, passive: true })
  // A screen reader or keyboard presses without a pointer.
  document.addEventListener('click', notePress, { capture: true, passive: true })
}

/** The latest press landed on a message whose text is being selected, so holding it selects. */
export function pressIsInSelectingText(): boolean {
  return currentArea !== null && lastPress !== null && currentArea.contains(lastPress.target)
}

/** Keeps where the message was pressed, before the actions sheet takes presses of its own. */
export function rememberPressedText(): void {
  const press = lastPress
  // The ⋯ under a message is in its row, outside its text.
  const area =
    press?.target.closest(AREA) ??
    press?.target.closest('[data-testid^="chat-row:"]')?.querySelector(AREA)
  remembered =
    press && area
      ? {
          area,
          from: press.target,
          x: press.x,
          dy: press.y - press.target.getBoundingClientRect().top
        }
      : null
}

/** Opens the remembered message's own text for selection, starting at the word that was pressed. */
export function selectPressedText({
  onStart,
  onUnavailable
}: {
  onStart: () => void
  onUnavailable: () => void
}): void {
  const press = remembered
  remembered = null
  endCurrent?.()
  if (!press?.area.isConnected) {
    onUnavailable()
    return
  }
  const { area } = press
  const end = openArea(area)
  let frames = 0
  const start = (): void => {
    if (currentArea !== area) {
      return
    }
    // A streamed reply may have redrawn the pressed span.
    const from = press.from.isConnected ? press.from : area
    const spot = nearestTextSpot(
      { x: press.x, y: from.getBoundingClientRect().top + press.dy },
      visibleLines(area)
    )
    if (spot) {
      onStart()
      holdAt(onNearestLetter(spot))
      return
    }
    frames += 1
    if (frames < UNCOVER_FRAMES) {
      requestAnimationFrame(start)
      return
    }
    end()
    onUnavailable()
  }
  requestAnimationFrame(start)
}

function openArea(area: Element): () => void {
  if (!document.getElementById(SELECTING)) {
    const style = document.createElement('style')
    style.id = SELECTING
    style.textContent = STYLE
    document.head.append(style)
  }
  const root = document.documentElement
  root.setAttribute(SELECTING, '')
  area.setAttribute(SELECTING, '')
  currentArea = area
  let selected = false
  let clearing: ReturnType<typeof setTimeout> | undefined
  // Pressables cancel the context menu of a held touch, and with it the system's Copy bar.
  const keepContextMenu = (event: Event): void => event.stopPropagation()
  const end = (): void => {
    clearTimeout(clearing)
    clearTimeout(holdMissed)
    document.removeEventListener('selectionchange', changed)
    document.removeEventListener('selectstart', started)
    document.removeEventListener('pointerdown', pressed, true)
    area.removeEventListener('contextmenu', keepContextMenu)
    root.removeAttribute(SELECTING)
    area.removeAttribute(SELECTING)
    if (currentArea === area) {
      currentArea = null
      endCurrent = null
    }
  }
  const changed = (): void => {
    clearTimeout(clearing)
    if (selectionIn(area)) {
      selected = true
      clearTimeout(holdMissed)
    } else if (selected) {
      clearing = setTimeout(end, CLEARED_MS)
    }
  }
  // The system's Select all starts at the page, whose ends can't be selected, and would come out empty.
  const started = (event: Event): void => {
    if (event.target === document.body) {
      event.preventDefault()
      document.getSelection()?.selectAllChildren(area)
      // A tap on selected text brings back the handles and Copy that a selection made here lacks.
      const spot = nearestTextSpot({ x: innerWidth / 2, y: innerHeight / 2 }, visibleLines(area))
      if (spot) {
        askShell(`tap,${spot.x},${spot.y}`)
      }
    }
  }
  const pressed = (event: PointerEvent): void => {
    if (event.target instanceof Node && !area.contains(event.target)) {
      document.getSelection()?.removeAllRanges()
      end()
    }
  }
  document.addEventListener('selectionchange', changed)
  document.addEventListener('selectstart', started)
  document.addEventListener('pointerdown', pressed, true)
  area.addEventListener('contextmenu', keepContextMenu)
  endCurrent = end
  return end
}

function selectionIn(area: Element): boolean {
  const selection = document.getSelection()
  return Boolean(selection && !selection.isCollapsed && area.contains(selection.anchorNode))
}

function holdAt(spot: { x: number; y: number }): void {
  if (askShell(`${spot.x},${spot.y}`)) {
    holdMissed = setTimeout(() => selectWordAt(spot), HOLD_WAIT_MS)
  } else {
    selectWordAt(spot)
  }
}

function askShell(touch: string): boolean {
  const shell: unknown = Reflect.get(window, HOLD_OBJECT)
  if (
    typeof shell !== 'object' ||
    shell === null ||
    !('postMessage' in shell) ||
    typeof shell.postMessage !== 'function'
  ) {
    return false
  }
  shell.postMessage(touch)
  return true
}

// Without the shell's hold the word is only highlighted; holding the text then brings the handles.
function selectWordAt({ x, y }: { x: number; y: number }): void {
  const at = document.caretRangeFromPoint(x, y)
  const selection = document.getSelection()
  if (!at || !selection) {
    return
  }
  selection.collapse(at.startContainer, at.startOffset)
  selection.modify('move', 'backward', 'word')
  selection.modify('extend', 'forward', 'word')
}

// Android selects nothing when the hold lands on the space between two words.
function onNearestLetter(spot: { x: number; y: number }): { x: number; y: number } {
  const at = document.caretRangeFromPoint(spot.x, spot.y)
  const text = at?.startContainer.nodeValue
  if (!at || !text) {
    return spot
  }
  const range = document.createRange()
  let nearest = spot
  let distance = Infinity
  const last = Math.min(text.length, at.startOffset + LETTER_REACH)
  for (let index = Math.max(0, at.startOffset - LETTER_REACH); index < last; index += 1) {
    if (!/[\p{L}\p{N}]/u.test(text.charAt(index))) {
      continue
    }
    range.setStart(at.startContainer, index)
    range.setEnd(at.startContainer, index + 1)
    const rect = range.getBoundingClientRect()
    // The near half: past the middle of a word's last letter counts as the space after it.
    const x = rect.left + rect.width / 4
    const onLine = rect.width > 0 && rect.top <= spot.y && rect.bottom >= spot.y
    if (onLine && Math.abs(x - spot.x) < distance) {
      distance = Math.abs(x - spot.x)
      nearest = { x, y: spot.y }
    }
  }
  return nearest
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
      // Holds must reach the text itself, not a bar, sheet or composer over it.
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
