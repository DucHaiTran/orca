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
import { useTurnTokenTurns } from './turn-token-keys'
import { turnsWokenBy } from './turn-woken-by'
import { useMobileTurnTokens } from './use-mobile-turn-tokens'

/** Turns whose lines say what they spent. `head`: names its model over a plain answer too.
 *  `foot`: ends on a line of its own. */
export type MobileNativeChatTurnTokenLines = {
  /** Each row's turn; absent: the chat's own. */
  turnKeys?: readonly (string | undefined)[]
  head: ReadonlySet<string>
  foot: ReadonlySet<string>
  /** Bars of turns the chat has no settled bar for. */
  extra: Readonly<Record<string, NativeChatTurnStatus>>
}

export const NO_TOKEN_LINES: MobileNativeChatTurnTokenLines = {
  head: new Set(),
  foot: new Set(),
  extra: {}
}
const UNTIMED: NativeChatTurnStatus = { startedAt: null, thinking: false, workedSeconds: 0 }

const timedStatus = (status: NativeChatTurnStatus | undefined) =>
  status === UNTIMED ? null : (status ?? null)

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
export function useTurnTokenLines(
  turnJournal: NativeChatTurnJournal | null,
  {
    rows,
    turnKeys: chatTurnKeys,
    isWorking
  }: {
    rows: readonly NativeChatMessage[]
    turnKeys: readonly (string | undefined)[]
    isWorking: boolean
  },
  {
    completedByTurn,
    activeTurnKey
  }: {
    completedByTurn: Readonly<Record<string, NativeChatTurnStatus>>
    activeTurnKey: string
  }
): {
  lines: MobileNativeChatTurnTokenLines
  /** `gap`: the foot's, where the row draws it. */
  rowProps: (index: number, drawsHead: boolean, gap: number | undefined) => TurnTokenRowProps
} {
  const { timings, turnKeys, contextWindows, unopened } = useTurnTokenTurns(
    turnJournal,
    rows,
    chatTurnKeys
  )
  const tokens = useMobileTurnTokens({
    enabled: turnJournal !== null,
    timings,
    rows,
    turnKeys,
    working: isWorking
  })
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
    const extra: Record<string, NativeChatTurnStatus> = {}
    for (const turnKey of new Set(turnKeys)) {
      if (turnKey === undefined || (isWorking && turnKey === activeTurnKey)) {
        continue
      }
      const spent = tokens.of(turnKey)
      const timed = completedByTurn[turnKey]?.workedSeconds != null
      if (spent === null && !(timed && wokenBy?.has(turnKey))) {
        continue
      }
      if (!timed) {
        extra[turnKey] =
          unopened?.id === turnKey && unopened.status
            ? { ...unopened.status, thinking: false }
            : UNTIMED
      }
      foot.add(turnKey)
      if (spent === undefined || (spent && spent.main.models.length > 0)) {
        head.add(turnKey)
      }
    }
    return { turnKeys, head, foot, extra }
  }, [activeTurnKey, completedByTurn, isWorking, tokens, turnKeys, unopened, wokenBy])
  return useMemo(
    () => ({
      lines,
      rowProps: (index, drawsHead, gap) => {
        const turnKey = turnKeys[index]
        if (!tokens || turnKey === undefined) {
          return {}
        }
        const spent = tokens.of(turnKey)
        return {
          ...(drawsHead && spent !== null
            ? { turnModel: spent ? tokenModelWords(spent.main.models) : '' }
            : {}),
          ...(gap !== undefined
            ? {
                turnFoot: {
                  status: timedStatus(completedByTurn[turnKey] ?? lines.extra[turnKey]),
                  tokens: spent ?? undefined,
                  contextWindow: contextWindows.get(turnKey),
                  wokenBy: wokenBy?.get(turnKey),
                  gap
                }
              }
            : {})
        }
      }
    }),
    [completedByTurn, contextWindows, lines, tokens, turnKeys, wokenBy]
  )
}
