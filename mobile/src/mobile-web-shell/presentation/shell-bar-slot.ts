/** Where the page's bar has room for Recent, as its native watcher reports it. */
export type ShellBarSlot =
  | { kind: 'at'; x: number }
  /** The page draws its own Recent. */
  | { kind: 'own' }
  /** Nothing said yet, or a menu, sheet or full-screen view covers the bar. */
  | { kind: 'unknown' }

/** Reads one report: a centre in CSS px, -1 for a page with its own Recent, any other negative for no bar. */
export function readShellBarSlot(x: number): ShellBarSlot {
  if (!Number.isFinite(x)) {
    return { kind: 'unknown' }
  }
  return x >= 0 ? { kind: 'at', x } : x === -1 ? { kind: 'own' } : { kind: 'unknown' }
}

/**
 * Recent's centre on the bar, or null to draw none. A chat keeps its place while a menu covers the bar, and
 * takes the usual one where nothing watches the bar (iOS); other screens show it only on a bar in sight.
 */
export function shellRecentCentre(
  slot: ShellBarSlot,
  chat: { onChat: boolean; last: number | null; usual: number }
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
