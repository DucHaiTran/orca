import { useMemo, useState } from 'react'
import { agentJournalSubmissionKey } from '../../../../../src/shared/agent-session/journal/agent-session-journal-item-key'
import {
  selectStructuredAgentSettledTurns,
  selectStructuredAgentTurnTimings,
  type StructuredAgentTurnTiming
} from '../../../../../src/shared/agent-session/view/structured-agent-session-turn-timing'
import { agentReportedContextWindow } from '../../../../../src/shared/agent-session/conversation-context/structured-agent-session-context-usage'
import { readAgentJournalTurn } from '../../../../../src/shared/agent-session/lifecycle/records/agent-session-turn-record'
import { structuredAgentTurnAnchors } from '../../../../../src/shared/native-chat/transcript/turns/native-chat-turn-membership'
import { rowsBesideStreamedText } from '../../../../../src/shared/agent-session/view/structured-agent-session-streamed-text-rows'
import type { AgentSessionLatestTurn } from '../../../../../src/shared/agent-session/agent-session-wire'
import type {
  AgentJournalRenderItem,
  AgentJournalSubmission
} from '../../../../../src/shared/agent-session/journal/agent-session-journal-types'
import type { NativeChatMessage } from '../../../../../src/shared/native-chat/native-chat-types'
import type { NativeChatTurnJournal } from '../../../../../src/shared/native-chat/transcript/turns/native-chat-turn-membership'
import type { NativeChatSettledTurn } from '../../../../../src/shared/native-chat/transcript/turns/native-chat-turn-status'

type TurnTimings = ReadonlyMap<string, StructuredAgentTurnTiming | null>
type TurnKeys = readonly (string | undefined)[]

/** Orca's own sends key their turn before it starts, so their row's time says nothing about it. */
const ORCA_SENT = agentJournalSubmissionKey('')

/** Whether the row asks a turn from before the chat was Orca's, which has no record. */
export function opensUnrecordedTurn(
  row: Pick<NativeChatMessage, 'id' | 'role' | 'queued' | 'unsent'>,
  turnKey: string | undefined,
  timings: TurnTimings
): boolean {
  return (
    turnKey === row.id &&
    row.role === 'user' &&
    !row.queued &&
    !row.unsent &&
    !timings.has(row.id) &&
    !row.id.startsWith(ORCA_SENT)
  )
}

/** Each row's turn, with the turns the chat itself does not group: those from before it was Orca's,
 *  and `unopened`, whose record is above the loaded rows. */
export function turnTokenKeys(
  rows: readonly NativeChatMessage[],
  turnKeys: TurnKeys,
  timings: TurnTimings,
  unopened: { id: string; rowIds: ReadonlySet<string> } | null
): TurnKeys {
  let unrecorded: string | undefined
  return rows.map((row, index) => {
    const turnKey = turnKeys[index]
    if (turnKey !== undefined) {
      if (turnKey !== unrecorded) {
        unrecorded = opensUnrecordedTurn(row, turnKey, timings) ? turnKey : undefined
      }
      return turnKey
    }
    if (unopened?.rowIds.has(row.id)) {
      return unopened.id
    }
    return row.unsent ? undefined : unrecorded
  })
}

/** The window the agent reported in each loaded turn, by the key its rows carry. */
export function turnContextWindows(
  items: readonly AgentJournalRenderItem[],
  submissions?: readonly AgentJournalSubmission[]
): ReadonlyMap<string, number> {
  const anchors = structuredAgentTurnAnchors(items, submissions)
  const windows = new Map<string, number>()
  for (const item of items) {
    const key = anchors.get(item.itemId)
    const tokens =
      key !== undefined && agentReportedContextWindow(readAgentJournalTurn(item.body)?.contextUsage)
    if (key !== undefined && tokens) {
      windows.set(key, tokens)
    }
  }
  return windows
}

const NO_TIMINGS: TurnTimings = new Map()
const NO_WINDOWS: ReadonlyMap<string, number> = new Map()

export type TurnTokenTurns = {
  timings: TurnTimings
  turnKeys: TurnKeys
  contextWindows: ReadonlyMap<string, number>
  /** The turn whose record is above the loaded rows, as its own bar would tell it. */
  unopened: { id: string; status: NativeChatSettledTurn | null } | null
}

export function useTurnTokenTurns(
  journal: NativeChatTurnJournal | null,
  rows: readonly NativeChatMessage[],
  turnKeys: TurnKeys
): TurnTokenTurns {
  const items = journal ? rowsBesideStreamedText(journal.items) : null
  const submissions = journal?.submissions
  const latest = journal?.latestTurn ?? null
  // Kept past the next turn's start: its rows are still on screen then.
  const [seen, setSeen] = useState<AgentSessionLatestTurn | null>(null)
  if (latest && latest !== seen && latest.turn.state !== 'running') {
    setSeen(latest)
  }
  const unopened = useMemo(() => {
    if (!items || !seen || items.some((item) => item.itemId === seen.itemId)) {
      return null
    }
    const rowIds = new Set(
      items.flatMap((item) =>
        item.turnScope?.kind === 'turn' && item.turnScope.turnItemId === seen.itemId
          ? [item.itemId]
          : []
      )
    )
    const record = {
      itemId: seen.itemId,
      observedAt: seen.observedAt,
      body: { kind: 'turn', ...seen.turn }
    } as AgentJournalRenderItem
    return {
      id: seen.itemId,
      rowIds,
      timings: selectStructuredAgentTurnTimings([record]),
      contextWindow: agentReportedContextWindow(seen.turn.contextUsage),
      status: selectStructuredAgentSettledTurns([record]).get(seen.itemId) ?? null
    }
  }, [items, seen])
  const timings = useMemo(() => {
    if (!items) {
      return NO_TIMINGS
    }
    const loaded = selectStructuredAgentTurnTimings(items, submissions)
    return unopened ? new Map([...unopened.timings, ...loaded]) : loaded
  }, [items, submissions, unopened])
  const contextWindows = useMemo(() => {
    const loaded = items ? turnContextWindows(items, submissions) : NO_WINDOWS
    return unopened?.contextWindow
      ? new Map([[unopened.id, unopened.contextWindow], ...loaded])
      : loaded
  }, [items, submissions, unopened])
  return useMemo(
    () => ({
      timings,
      contextWindows,
      turnKeys: items ? turnTokenKeys(rows, turnKeys, timings, unopened) : turnKeys,
      unopened
    }),
    [contextWindows, items, rows, timings, turnKeys, unopened]
  )
}
