import { useMemo } from 'react'
import { rowsBesideStreamedText } from '../../../../../src/shared/agent-session/view/structured-agent-session-streamed-text-rows'
import type { NativeChatMessage } from '../../../../../src/shared/native-chat/native-chat-types'
import type { NativeChatTurnJournal } from '../../../../../src/shared/native-chat/transcript/turns/native-chat-turn-membership'
import type { NativeChatTurnStatus } from '../../../../../src/shared/native-chat/transcript/turns/native-chat-turn-status'
import {
  mobileNativeChatRowDrawsContent,
  type MobileNativeChatRowShape
} from '../transcript/projection/mobile-native-chat-row-gaps'
import type { MobileNativeChatTurnBars } from '../transcript/turn-state/mobile-native-chat-turn-bar-sides'
import type { MobileNativeChatTurnFootFacts } from './turn-foot-facts'
import { tokenModelWords } from './turn-token-words'
import { turnsWokenBy } from './turn-woken-by'
import type { MobileTurnTokens } from './use-mobile-turn-tokens'

/** Turns whose lines say what they spent. `head`: names its model over a plain answer too.
 *  `foot`: ends on a line of its own. */
export type MobileNativeChatTurnTokenLines = {
  head: ReadonlySet<string>
  foot: ReadonlySet<string>
}

export const NO_TOKEN_LINES: MobileNativeChatTurnTokenLines = { head: new Set(), foot: new Set() }

/** The row each turn's last line draws under: the last that draws anything, or else its bar's. */
export function turnFootRows(
  foot: ReadonlySet<string>,
  turnKeys: readonly (string | undefined)[],
  { bars, quiet }: Pick<MobileNativeChatTurnBars, 'bars' | 'quiet'>,
  rowContent: (index: number) => Omit<MobileNativeChatRowShape, 'bar' | 'foot'>
): ReadonlyMap<string, number> {
  const found = new Map<string, number>()
  if (foot.size === 0) {
    return found
  }
  for (let index = turnKeys.length - 1; index >= 0; index -= 1) {
    const turnKey = turnKeys[index]
    if (
      turnKey !== undefined &&
      foot.has(turnKey) &&
      !found.has(turnKey) &&
      mobileNativeChatRowDrawsContent(rowContent(index))
    ) {
      found.set(turnKey, index)
    }
  }
  for (const turnKey of foot) {
    const bar = bars.get(turnKey)
    if (bar && !found.has(turnKey) && !quiet?.turns.has(turnKey)) {
      found.set(turnKey, bar.index)
    }
  }
  return found
}

type TurnTokenRowProps = { turnModel?: string; turnFoot?: MobileNativeChatTurnFootFacts }

/** Which turns name their model and end on a token line, and what a row of one then draws. */
export function useTurnTokenLines({
  tokens,
  rows,
  turnKeys,
  completedByTurn,
  turnJournal
}: {
  tokens: MobileTurnTokens
  rows: readonly NativeChatMessage[]
  turnKeys: readonly (string | undefined)[]
  completedByTurn: Readonly<Record<string, NativeChatTurnStatus>>
  turnJournal: NativeChatTurnJournal | null
}): {
  lines: MobileNativeChatTurnTokenLines
  /** `gap`: the foot's, where the row draws it. */
  rowProps: (
    turnKey: string | undefined,
    drawsHead: boolean,
    gap: number | undefined
  ) => TurnTokenRowProps
} {
  const items = tokens && turnJournal ? rowsBesideStreamedText(turnJournal.items) : undefined
  const wokenBy = useMemo(
    () => (tokens ? turnsWokenBy(rows, turnKeys, items) : undefined),
    [items, rows, tokens, turnKeys]
  )
  const lines = useMemo(() => {
    if (!tokens) {
      return NO_TOKEN_LINES
    }
    const head = new Set<string>()
    const foot = new Set<string>()
    for (const [turnKey, status] of Object.entries(completedByTurn)) {
      const spent = tokens.of(turnKey)
      if (status.workedSeconds == null || (spent === null && !wokenBy?.has(turnKey))) {
        continue
      }
      foot.add(turnKey)
      if (spent === undefined || (spent && spent.main.models.length > 0)) {
        head.add(turnKey)
      }
    }
    return { head, foot }
  }, [completedByTurn, tokens, wokenBy])
  return useMemo(
    () => ({
      lines,
      rowProps: (turnKey, drawsHead, gap) => {
        if (!tokens || turnKey === undefined) {
          return {}
        }
        const spent = tokens.of(turnKey)
        const status = completedByTurn[turnKey]
        return {
          ...(drawsHead && spent !== null
            ? { turnModel: spent ? tokenModelWords(spent.main.models) : '' }
            : {}),
          ...(status && gap !== undefined
            ? {
                turnFoot: {
                  status,
                  tokens: spent ?? undefined,
                  wokenBy: wokenBy?.get(turnKey),
                  gap
                }
              }
            : {})
        }
      }
    }),
    [completedByTurn, lines, tokens, wokenBy]
  )
}
