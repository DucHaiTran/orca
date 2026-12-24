import type { NativeChatTurnStatus } from '../../../../../../src/shared/native-chat/transcript/turns/native-chat-turn-status'

export type MobileNativeChatTurnBars = {
  bars: ReadonlyMap<string, { index: number; above: boolean }>
  quiet: { ids: ReadonlySet<string>; turns: ReadonlySet<string> } | null
  active: NativeChatTurnStatus | null
  activeTurnKey: string | null | undefined
}

const UNFINISHED_VERDICTS: ReadonlySet<string> = new Set(['failure', 'cancellation', 'superseded'])

/** A turn's line draws while the turn runs; once settled, only when it hides steps to open, names its
 *  model, or the turn failed or was stopped. */
function mobileNativeChatTurnLineDraws(
  status: NativeChatTurnStatus | null | undefined,
  foldable: boolean
): status is NativeChatTurnStatus {
  return (
    status != null &&
    (status.workedSeconds == null ||
      foldable ||
      (status.verdict !== undefined && UNFINISHED_VERDICTS.has(status.verdict)))
  )
}

/** The rows that draw their turn's bar, and on which side: a turn whose line draws and isn't quiet. */
export function mobileNativeChatBarSides(
  turnBars: MobileNativeChatTurnBars,
  completedByTurn: Readonly<Record<string, NativeChatTurnStatus>>,
  foldable: ReadonlySet<string>,
  head: ReadonlySet<string>,
  footRows: ReadonlyMap<string, number>
): Map<number, 'above' | 'below'> {
  const sides = new Map<number, 'above' | 'below'>()
  for (const [turnKey, bar] of turnBars.bars) {
    const status = turnKey === turnBars.activeTurnKey ? turnBars.active : completedByTurn[turnKey]
    // With nothing between them, a plain turn's last line says it all.
    if (footRows.get(turnKey) === bar.index && !bar.above && !foldable.has(turnKey)) {
      continue
    }
    if (
      mobileNativeChatTurnLineDraws(status, foldable.has(turnKey) || head.has(turnKey)) &&
      !turnBars.quiet?.turns.has(turnKey)
    ) {
      sides.set(bar.index, bar.above ? 'above' : 'below')
    }
  }
  return sides
}
