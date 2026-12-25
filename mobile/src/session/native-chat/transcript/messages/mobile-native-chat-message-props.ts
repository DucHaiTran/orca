import type * as Chat from '../../../../../../src/shared/native-chat/native-chat-types'
import { isNativeChatProviderTurnStart } from '../../../../../../src/shared/native-chat/transcript/turns/native-chat-provider-turn-start'
import { isAgentSessionReplyBoundary } from '../../../../../../src/shared/agent-session/journal/agent-session-reply-boundary'
import { isTaskListControlFrameMessage } from '../../../../../../src/shared/native-chat/input/task-lists/native-chat-task-list-frames'
import type { NativeChatResolvedPrompt } from '../../../../../../src/shared/native-chat/input/questions/native-chat-resolution-receipt'
import type { MobileNativeChatTurnSummary } from '../turn-state/mobile-native-chat-turn-summary'
import type { NativeChatTurnStatus } from '../../../../../../src/shared/native-chat/transcript/turns/native-chat-turn-status'

export type MobileNativeChatMessageProps = {
  message: Chat.NativeChatMessage
  // Stable placement key survives older messages joining a folded row.
  rowKey?: string
  runOwner?: string
  // Only the newest live assistant row can still grow.
  mayStillGrow?: boolean
  // Compare plan updates against the prior write, not an empty checklist.
  previousTodoWrite?: Chat.NativeChatToolCallBlock
  previousUpdatePlan?: Chat.NativeChatToolCallBlock
  fontScale?: number
  turnStatus?: NativeChatTurnStatus | null
  /** The model and effort the turn's line names; empty while they are read. */
  turnModel?: string
  turnStatusAbove?: boolean
  /** The live turn's line stands in for a bare "Working…" or "Waiting for <agent>…" live line under it, which is not drawn. */
  turnStatusLive?: boolean
  /** What the turn did, said by its settled line. */
  turnSummary?: MobileNativeChatTurnSummary
  /** Drawn between the reply and its copy and ⋯: the turn's changes. */
  beforeActions?: React.ReactNode
  /** Drawn at the start of your own message's action line, such as a group room's time. */
  ownMetaLead?: React.ReactNode
  /** The list's gap between the turn line and the rest of the row. */
  turnStatusGap?: number
  turnExpanded?: boolean
  turnKey?: string
  /** The chat may rewind to this row, by desktop's `nativeChatRowOffersRewind`. */
  rewindable?: true
  onToggleTurn?: (turnKey: string) => void
  activeTurnIsWorking?: boolean
  trailingRun?: boolean
  // The run's first row draws all members; later members render no duplicate activity.
  workRun?: readonly Chat.NativeChatMessage[]
  joinsWorkRun?: boolean
  foldedAway?: boolean
  openReasoning?: ReadonlySet<string>
  structuredActivityUi?: boolean
  // Hide the reasoning row while the live activity line discloses the same block.
  reasoningIsLive?: boolean
  reasoningExpanded?: boolean
  onToggleReasoning?: (key: string) => void
  unsentNotice?: string
  /** The unsent notice is one only a newer Orca on the chat's computer fixes: its Update shows. */
  unsentHostUpdate?: boolean
  receipt?: NativeChatResolvedPrompt
  awaiting?: boolean
  userMessageOpen?: boolean
  onToggleUserMessage?: (messageId: string) => void
  /** No copy and ⋯ under a reply: a group room puts them on its turn's time line, and a chat only under a settled turn's last words. */
  withoutMeta?: boolean
  /** Pre-resolved by the row wrapper so a row subscribes to folded bot mail at most once. */
  foldedIntoRequest?: boolean
}

/** A row that draws only its turn line: a member of a work run, folded work, or a turn mark. */
export function mobileNativeChatRowIsBarOnly(
  props: Pick<MobileNativeChatMessageProps, 'message' | 'joinsWorkRun' | 'foldedAway' | 'receipt'>
): boolean {
  const { message } = props
  return (
    props.joinsWorkRun === true ||
    (props.foldedAway === true && !props.receipt) ||
    isNativeChatProviderTurnStart(message) ||
    isAgentSessionReplyBoundary(message) ||
    isTaskListControlFrameMessage(message)
  )
}
