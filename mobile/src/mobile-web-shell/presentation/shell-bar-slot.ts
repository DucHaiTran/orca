/** Where the page's bar has room for Recent, as its native watcher reports it. */
export type ShellBarSlot =
  /** `opacity` and `tappable` follow the page's Back, so Recent dims and sleeps with the bar;
   *  `moved` counts the page's buttons put beside Back for it. */
  | { kind: 'at'; x: number; opacity: number; tappable: boolean; moved: number }
  /** The page draws its own Recent, or shows an image full screen. */
  | { kind: 'own' }
  /** Nothing said yet, or a menu, sheet or full-screen view covers the bar. */
  | { kind: 'unknown' }

/** Reads one report: a centre in CSS px, -1 for a page with its own Recent, any other negative for no bar. */
export function readShellBarSlot(report: {
  x: number
  opacity?: number
  tappable?: boolean
  moved?: number
}): ShellBarSlot {
  const { x } = report
  if (!Number.isFinite(x)) {
    return { kind: 'unknown' }
  }
  if (x < 0) {
    return x === -1 ? { kind: 'own' } : { kind: 'unknown' }
  }
  const opacity = Number.isFinite(report.opacity) ? Math.min(1, Math.max(0, report.opacity!)) : 1
  return { kind: 'at', x, opacity, tappable: report.tappable !== false, moved: report.moved ?? 0 }
}

export function sameShellBarSlot(a: ShellBarSlot, b: ShellBarSlot): boolean {
  if (a.kind !== 'at' || b.kind !== 'at') {
    return a.kind === b.kind
  }
  return a.x === b.x && a.opacity === b.opacity && a.tappable === b.tappable && a.moved === b.moved
}

/**
 * Recent's centre on the bar, or null to draw none. A chat keeps what its bar last had while a menu covers
 * it, and takes `usual` where nothing watches the bar (iOS); other screens show it only on a bar in sight.
 */
export function shellRecentCentre(
  slot: ShellBarSlot,
  chat: { onChat: boolean; last: number | null; usual: number | null }
): number | null {
  switch (slot.kind) {
    case 'at':
      return slot.x
    case 'own':
      return null
    case 'unknown':
      return chat.onChat ? (chat.last ?? chat.usual) : null
  }
}
