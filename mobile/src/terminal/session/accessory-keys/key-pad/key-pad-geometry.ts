import { KEY_PAD_COLUMNS } from '../../../key-input/terminal-key-pad'
import { spacing } from '../../../../theme/mobile-theme'

export const KEY_PAD_GAP = spacing.xs
/** Inset from the dock's sides: a seventh of a small phone has no width to spare. */
export const KEY_PAD_MARGIN = spacing.xsm
/** Below this the window is a phone on its side or a short split: smaller keys, controls beside them. */
const SHORT_WINDOW_HEIGHT = 520

export function keyPadIsShort(windowHeight: number): boolean {
  return windowHeight < SHORT_WINDOW_HEIGHT
}

export function keyPadKeyHeight(short: boolean): number {
  return short ? 34 : 40
}

/**
 * The slot under a key dragged by (dx, dy) from slot `from`, by where the key's centre is now, held
 * to the grid. Slots past the last key count as the end.
 */
export function keyPadDropIndex({
  from,
  dx,
  dy,
  pageWidth,
  keyHeight,
  keyCount
}: {
  from: number
  dx: number
  dy: number
  pageWidth: number
  keyHeight: number
  keyCount: number
}): number {
  const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max)
  const columnStep = (pageWidth + KEY_PAD_GAP) / KEY_PAD_COLUMNS
  const column = clamp(
    Math.round((from % KEY_PAD_COLUMNS) + (columnStep > 0 ? dx / columnStep : 0)),
    KEY_PAD_COLUMNS - 1
  )
  const row = clamp(
    Math.round(Math.floor(from / KEY_PAD_COLUMNS) + dy / (keyHeight + KEY_PAD_GAP)),
    1
  )
  return Math.min(row * KEY_PAD_COLUMNS + column, keyCount - 1)
}
