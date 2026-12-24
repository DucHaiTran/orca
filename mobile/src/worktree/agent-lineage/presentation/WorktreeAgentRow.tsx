import { agentNoUpdateLabel } from '../../../../../src/shared/agent-status/presentation/agent-row-decay-state'
import { MobileForkMarkedName } from '../../../session/fork/MobileForkMarkedName'
import { mobileForkAccessibleName } from '../../../session/fork/mobile-fork-marked-name'
import { memo, type ReactNode } from 'react'
import { Bell, GitBranch } from 'lucide-react-native'
import { listedAgentVerdict } from '../../../agents/agent-list-rows'
import { useMobileTranslation } from '../../../i18n/use-mobile-translation'
import { getUiIntlLocale } from '../../../i18n/ui-intl-locale'
import { sessionLineSize, sessionLineTime } from '../../session-lines/session-line-meta'
import { Text, View } from 'react-native'
import { formatAgentTypeLabel } from '../../../../../src/shared/agent-status/presentation/agent-type-label'
import { SessionLinePressable } from '../../session-lines/SessionLinePressable'
import type { RuntimeWorktreeAgentRow } from '../../../../../src/shared/worktree/catalog/runtime-worktree-contracts'
import { withoutNativeChatVisualDirectiveLines } from '../../../../../src/shared/native-chat/visuals/native-chat-visual-directive'
import { spacing, typography } from '../../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../../theme/themed-styles'
import { useMobileColors } from '../../../theme/use-mobile-color-scheme'
import {
  agentDisplayForkedLead,
  agentDisplayLabel,
  agentDotState,
  agentRowTimeAt,
  agentSessionTitle,
  formatTimeAgo
} from '../agent-row-display'
import { AgentStateDot } from '../../../agents/presentation/AgentStateDot'
import { MobileAgentIcon } from '../../../components/icons/MobileAgentIcon'
import type { AgentChildRowModel } from '../../../../../src/shared/agent-status/presentation/agent-child-row-model'
import { mobileAgentChildRowText } from '../mobile-agent-child-row-text'
import { useSessionLineFact } from '../../../host-screen/workspace-list/session-line-facts-store'
import { SessionActivityDot, isActiveSessionState } from '../../session-lines/SessionActivityDot'
import { SessionBotBadge } from '../../session-lines/SessionBotBadge'

export const AGENT_ROW_INDENT_PER_DEPTH = 14

type Props = {
  agent: RuntimeWorktreeAgentRow
  depth: number
  now: number
  // Use workspace’s unvisited signal for agent bold/foreground too, matching desktop.
  unvisited: boolean
  childRow?: AgentChildRowModel
  isReadOnly?: boolean
  onPress?: (paneKey: string) => void
  onLongPress?: () => void
  trailing?: ReactNode
  /** Workspace-list session line: the session's name in a larger font, like a tab title. */
  prominent?: boolean
  botOwnerId?: string
  /** The workspace's branch, first on a session line's second line. */
  branch?: string
}

// Match compact desktop DashboardAgentRow: state→identity→message/prompt→age.
function WorktreeAgentRowComponent({
  agent,
  depth,
  now,
  unvisited,
  childRow,
  isReadOnly,
  onPress,
  onLongPress,
  trailing,
  prominent = false,
  botOwnerId,
  branch
}: Props) {
  const colors = useMobileColors()
  const styles = useThemedStyles(stylesSheet)
  const t = useMobileTranslation()
  const dotState = childRow?.displayState ?? agentDotState(agent, now)
  // A session line is named as Agent history names it, once the host has said.
  const lineFact = useSessionLineFact(agent.paneKey)
  const sessionLine = prominent && !childRow
  // Visuals render only in transcript; row keeps surrounding prose and treats visual-only reply as empty.
  const reply = agent.lastAssistantMessage
  const label = agentDisplayLabel(
    reply
      ? { ...agent, lastAssistantMessage: withoutNativeChatVisualDirectiveLines(reply) }
      : agent,
    now,
    t
  )
  // A session line names the session, else its agent; never its status.
  const sessionTitle = sessionLine
    ? (lineFact?.title ?? agentSessionTitle(agent) ?? formatAgentTypeLabel(agent.agentType))
    : null
  const forkedLead = sessionTitle ? null : agentDisplayForkedLead(agent, label)
  const childText = childRow ? mobileAgentChildRowText(childRow, now, t) : null
  const timeAt = childRow
    ? childRow.firstObservedAt
    : Math.max(agentRowTimeAt(agent), sessionLine ? (lineFact?.lastActivityAt ?? 0) : 0)
  // Like desktop, a silent row reports how long since its last update, not when its turn began.
  const ts =
    childRow && timeAt <= 0
      ? ''
      : !childRow && dotState === 'unverifiable'
        ? agentNoUpdateLabel(agent, now)
        : formatTimeAgo(timeAt, now, t)
  // As 9remote's rows: when the session last moved and how big its transcript is.
  const meta = sessionLine
    ? [sessionLineTime(timeAt, now, getUiIntlLocale()), sessionLineSize(lineFact?.sizeBytes)]
        .filter(Boolean)
        .join(' · ')
    : ''

  const titleLine = (
    <>
      <Text
        style={[
          styles.label,
          prominent && !childRow && styles.labelProminent,
          unvisited && styles.labelUnvisited
        ]}
        numberOfLines={1}
        accessibilityLabel={
          !childText && forkedLead
            ? `${mobileForkAccessibleName(forkedLead.name, t)}${forkedLead.rest}`
            : undefined
        }
      >
        {childText ? (
          <>
            {childText.lead}
            {childText.trail ? ` · ${childText.trail}` : ''}
          </>
        ) : forkedLead ? (
          <>
            <MobileForkMarkedName name={forkedLead.name} />
            {forkedLead.rest}
          </>
        ) : (
          (sessionTitle ?? label)
        )}
      </Text>
      {sessionLine && botOwnerId ? <SessionBotBadge botId={botOwnerId} /> : null}
      {!childRow && listedAgentVerdict(agent)?.unread ? (
        <Bell
          size={12}
          color={colors.statusAmber}
          fill={colors.statusAmber}
          accessibilityLabel={t('agents.list.unread', 'Unread')}
        />
      ) : null}
    </>
  )

  const content = (
    <View
      style={[
        styles.row,
        sessionLine && styles.rowSession,
        { paddingLeft: depth * AGENT_ROW_INDENT_PER_DEPTH }
      ]}
    >
      {sessionLine ? (
        <SessionActivityDot active={isActiveSessionState(dotState)} />
      ) : (
        <AgentStateDot state={dotState} />
      )}
      {/* Use desktop-style agent identity logo instead of two-letter code. */}
      {!childRow && agent.agentType ? (
        <MobileAgentIcon
          agentId={agent.agentType}
          size={sessionLine ? 20 : prominent ? 16 : 13}
          codeMode={agent.codeMode ?? lineFact?.codeMode}
        />
      ) : null}
      {sessionLine ? (
        <View style={styles.sessionBody}>
          <View style={styles.sessionTitleLine}>{titleLine}</View>
          {meta || branch ? (
            <View style={styles.metaLine}>
              {branch ? (
                <>
                  <GitBranch size={10} color={colors.textMuted} />
                  <Text style={[styles.meta, styles.metaBranch]} numberOfLines={1}>
                    {branch}
                  </Text>
                </>
              ) : null}
              <Text style={styles.meta} numberOfLines={1}>
                {meta}
              </Text>
            </View>
          ) : null}
        </View>
      ) : (
        titleLine
      )}
      {trailing}
      {sessionLine ? null : <Text style={styles.time}>{ts}</Text>}
    </View>
  )
  return onPress ? (
    <SessionLinePressable
      disabled={isReadOnly}
      onPress={() => onPress(agent.paneKey)}
      onLongPress={onLongPress}
    >
      {content}
    </SessionLinePressable>
  ) : (
    content
  )
}

export const WorktreeAgentRow = memo(WorktreeAgentRowComponent)

const stylesSheet = themedStyleSheet((colors) => ({
  // Tall enough to tap: each agent opens its own pane from the workspace list.
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 28,
    marginTop: 1
  },
  label: {
    flex: 1,
    fontSize: 12,
    color: colors.textMuted
  },
  // As tall as a Recent row, so a finger finds it.
  rowSession: {
    minHeight: 52,
    gap: spacing.sm
  },
  sessionBody: { flex: 1, minWidth: 0, gap: 1 },
  sessionTitleLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  metaLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  // The branch gives way first, never the time or the size.
  meta: { flexShrink: 0, fontSize: 11, color: colors.textMuted, fontFamily: typography.monoFamily },
  metaBranch: { flexShrink: 1, fontStyle: 'italic', marginRight: spacing.sm },
  labelProminent: {
    fontSize: 15,
    color: colors.textPrimary
  },
  labelUnvisited: {
    color: colors.textPrimary,
    fontWeight: '600'
  },
  time: {
    fontSize: 10,
    color: colors.textMuted
  }
}))
