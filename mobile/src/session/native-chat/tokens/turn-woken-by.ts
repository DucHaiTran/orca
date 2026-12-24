import { readAgentJournalTurn } from '../../../../../src/shared/agent-session/lifecycle/records/agent-session-turn-record'
import type { NativeChatMessage } from '../../../../../src/shared/native-chat/native-chat-types'
import type { NativeChatTurnJournal } from '../../../../../src/shared/native-chat/transcript/turns/native-chat-turn-membership'

/** What started a turn no person asked for. */
export type TurnWokenBy = 'agent' | 'automation' | 'background' | 'orca'

function wokenByRow(row: NativeChatMessage): TurnWokenBy | undefined {
  if (row.automationRun) {
    return 'automation'
  }
  if (row.from) {
    return 'agent'
  }
  return row.orcaNotice === 'bot-created' ||
    row.orcaNotice === 'took-over' ||
    row.restartContinuation === true
    ? 'orca'
    : undefined
}

/** Turns with a known cause other than a person; a turn whose opener is not loaded stays out. */
export function turnsWokenBy(
  rows: readonly NativeChatMessage[],
  turnKeys: readonly (string | undefined)[],
  items: NativeChatTurnJournal['items'] | undefined
): ReadonlyMap<string, TurnWokenBy> {
  const woken = new Map<string, TurnWokenBy>()
  rows.forEach((row, index) => {
    const by = row.role === 'user' && turnKeys[index] === row.id ? wokenByRow(row) : undefined
    if (by) {
      woken.set(row.id, by)
    }
  })
  for (const item of items ?? []) {
    // A record naming itself is a turn the agent resumed on its own.
    if (item.body.kind === 'turn' && readAgentJournalTurn(item.body)?.userItemId === item.itemId) {
      woken.set(item.itemId, 'background')
    }
  }
  return woken
}
