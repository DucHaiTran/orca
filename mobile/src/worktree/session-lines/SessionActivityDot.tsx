import { View } from 'react-native'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { AgentDotState } from '../agent-lineage/agent-row-display'
import {
  AGENT_INACTIVE_DOT_COLOR,
  AGENT_STATUS_DOT_SIZE
} from '../../agents/presentation/AgentSpinner'

// The workspace row's dot size and colors, so a branch and its sessions read alike.
export const SESSION_ACTIVITY_DOT_SIZE = AGENT_STATUS_DOT_SIZE

const ACTIVE: ReadonlySet<AgentDotState> = new Set([
  'working',
  'monitoring',
  'blocked',
  'waiting',
  'permission'
])

/** Whether a session line reads as active: its agent is mid-turn or waiting on the user. */
export function isActiveSessionState(state: AgentDotState | null | undefined): boolean {
  return state ? ACTIVE.has(state) : false
}

/** Green while a session is active, grey otherwise, in one slot so the lines stay aligned. */
export function SessionActivityDot({ active }: { active: boolean }) {
  const colors = useMobileColors()
  const t = useMobileTranslation()
  return (
    <View
      accessibilityLabel={
        active
          ? t('components.worktreeListRow.sessionActive', 'Active')
          : t('components.worktreeListRow.sessionInactive', 'Inactive')
      }
      style={{
        width: SESSION_ACTIVITY_DOT_SIZE,
        height: SESSION_ACTIVITY_DOT_SIZE,
        borderRadius: SESSION_ACTIVITY_DOT_SIZE / 2,
        backgroundColor: active ? colors.agentDone : AGENT_INACTIVE_DOT_COLOR
      }}
    />
  )
}
