import { RUBBER_BAND } from '../motion/gesture-release-motion'

// iOS's rubber band: the further past the actions, the less of the drag the row follows.
function rubberBand(overshoot: number, rowWidth: number): number {
  'worklet'
  const band = RUBBER_BAND.edge
  return (overshoot * rowWidth * band) / (rowWidth + band * overshoot)
}

/**
 * Where a drag to `x`, past the actions `limit` wide on its side, puts the row. A side with no action
 * stays put; one whose release is the press follows the finger; the rest stretch.
 */
export function pastActions(x: number, limit: number, follows: boolean, rowWidth: number): number {
  'worklet'
  if (limit === 0) {
    return 0
  }
  return follows ? x : limit + Math.sign(limit) * rubberBand(Math.abs(x - limit), rowWidth)
}
