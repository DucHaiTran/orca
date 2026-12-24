import type { SizeTarget } from '../session-sizes/session-size-store'
import { sessionSizeTarget } from '../session-sizes/size-targets'
import { useSizeText } from '../session-sizes/use-session-size'
import type { AgentListRow } from './agent-list-rows'

export const agentRowSizeTarget = (row: AgentListRow): SizeTarget | null =>
  sessionSizeTarget(row.hostId, row.entry.agent.paneKey, row.entry.executionHost)

/** The row's transcript size, which its lists show after the age; '' while unknown. */
export function useAgentRowSize(row: AgentListRow | null): string {
  return useSizeText(row && agentRowSizeTarget(row), row?.entry.agent.stateStartedAt)
}
