export type TextLine = { left: number; right: number; y: number; link: boolean }

// Holding a link offers the link, not its words, so plain text a few lines away is the better start.
const LINK_COST_PX = 120

/** The point on a line of text closest to a press; null when no line is in sight. */
export function nearestTextSpot(
  press: { x: number; y: number },
  lines: readonly TextLine[]
): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null
  let bestCost = Infinity
  for (const line of lines) {
    const inset = Math.min(2, (line.right - line.left) / 2)
    const x = Math.min(Math.max(press.x, line.left + inset), line.right - inset)
    const cost = Math.hypot(x - press.x, line.y - press.y) + (line.link ? LINK_COST_PX : 0)
    if (cost < bestCost) {
      best = { x, y: line.y }
      bestCost = cost
    }
  }
  return best
}
