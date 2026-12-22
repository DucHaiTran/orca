import { AgentStateDot } from '../../agents/presentation/AgentStateDot'
import type { AgentDotState } from '../../worktree/agent-lineage/agent-row-display'
import {
  SessionActivityDot,
  isActiveSessionState
} from '../../worktree/session-lines/SessionActivityDot'

/** The computer page's dot, green while running and grey at rest, with the app's question mark while it waits on you. */
export function RecentStatusDot({ state }: { state: AgentDotState }) {
  return state === 'blocked' || state === 'waiting' || state === 'permission' ? (
    <AgentStateDot state={state} size={14} />
  ) : (
    <SessionActivityDot active={isActiveSessionState(state)} />
  )
}
