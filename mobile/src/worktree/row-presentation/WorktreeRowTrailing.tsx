import { Pressable, Text, View } from 'react-native'
import {
  Bot,
  Folder,
  GitGraph,
  History,
  SquareTerminal,
  type LucideIcon
} from 'lucide-react-native'
import { chatPaneKeySessionId } from '../../../../src/shared/agent-session/view/chat-pane-address'
import type { WorktreeQuickScreen } from '../../host-screen/workspace-actions/use-open-worktree-screen'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { Worktree } from '../workspace-list/workspace-list-types'
import { WorktreeAgentList } from '../agent-lineage/presentation/WorktreeAgentList'
import {
  unlistedTerminalTabs,
  type WorkspaceTerminalTab
} from '../../host-screen/workspace-list/use-workspace-terminal-tabs'
import { MobileAgentIcon } from '../../components/icons/MobileAgentIcon'
import { worktreeListRowStylesSheet } from './worktree-list-row-styles'
import { SessionLinePressable } from '../session-lines/SessionLinePressable'
import { SessionMoreButton } from '../session-lines/SessionMoreButton'
import { SessionActivityDot } from '../session-lines/SessionActivityDot'
import type {
  OnWorkspaceSessionAction,
  WorkspaceSessionAction,
  WorkspaceSessionRef
} from '../session-lines/workspace-session-ref'
import { agentSessionTitle } from '../agent-lineage/agent-row-display'
import { formatAgentTypeLabel } from '../../../../src/shared/agent-status/presentation/agent-type-label'

// Agent history, Git Graph, Files: one fixed order, so each button keeps its place on every row.
const QUICK_ORDER: readonly WorktreeQuickScreen[] = ['agentHistory', 'gitGraph', 'files']

const QUICK_ICON: Record<WorktreeQuickScreen, LucideIcon> = {
  agentHistory: History,
  gitGraph: GitGraph,
  files: Folder
}

// A 28 pt button grown to a 44 pt target vertically without making the row taller.
const QUICK_HIT_SLOP = { top: 8, bottom: 8, left: 2, right: 2 } as const

/** The row's quick buttons, pinned to its right edge; the name gives way before they do. */
export function WorktreeRowQuickButtons({
  quickScreens,
  onQuickOpen,
  botOwned
}: {
  quickScreens?: readonly WorktreeQuickScreen[]
  onQuickOpen: (screen: WorktreeQuickScreen) => void
  /** The row, when a bot that still owns it should be marked before the buttons. */
  botOwned?: Worktree
}) {
  const colors = useMobileColors()
  const styles = useThemedStyles(worktreeListRowStylesSheet)
  const t = useMobileTranslation()
  const offered = QUICK_ORDER.filter((screen) => quickScreens?.includes(screen))
  const badge = botOwned ? <WorktreeBotBadge item={botOwned} /> : null
  if (offered.length === 0) {
    return badge
  }
  const quickLabel = (screen: WorktreeQuickScreen) =>
    screen === 'files'
      ? t('components.worktreeListRow.openFiles', 'Files')
      : screen === 'gitGraph'
        ? t('components.worktreeListRow.openGitGraph', 'Git Graph')
        : t('components.worktreeListRow.openAgentHistory', 'Agent history')
  return (
    <View style={styles.rowTrailing}>
      {badge}
      {offered.map((screen) => {
        const Icon = QUICK_ICON[screen]
        return (
          <Pressable
            key={screen}
            accessibilityRole="button"
            accessibilityLabel={quickLabel(screen)}
            hitSlop={QUICK_HIT_SLOP}
            onPress={(event) => {
              event.stopPropagation()
              onQuickOpen(screen)
            }}
            style={({ pressed }) => [styles.quickButton, pressed && styles.quickButtonPressed]}
          >
            <Icon size={15} color={colors.textSecondary} strokeWidth={2} />
          </Pressable>
        )
      })}
    </View>
  )
}

/** Marks a workspace a bot created or was handed, while that bot still owns it. */
export function WorktreeBotBadge({ item }: { item: Worktree }) {
  const colors = useMobileColors()
  const styles = useThemedStyles(worktreeListRowStylesSheet)
  const t = useMobileTranslation()
  if (!item.botOwner || item.botOwner.released) {
    return null
  }
  return (
    <View
      style={styles.botBadge}
      accessibilityLabel={t('components.worktreeListRow.botWorkspace', 'Bot workspace')}
    >
      <Bot size={11} color={colors.skillToken} strokeWidth={2.2} />
    </View>
  )
}

/** Plain terminals open in the workspace, one line under its agents; agent CLIs count as agents. */
export function plainTerminalCount(item: Worktree): number {
  const agentTerminals = (item.agents ?? []).filter(
    (agent) => agent.parentPaneKey === null && !chatPaneKeySessionId(agent.paneKey)
  ).length
  return Math.max(0, item.liveTerminalCount - agentTerminals)
}

/** The workspace's plain terminals as a line like an agent's; a tap opens the workspace there. */
export function WorktreeTerminalLine({
  count,
  title,
  disabled,
  onPress,
  onLongPress,
  onMenu,
  agentType
}: {
  count: number
  /** The agent CLI it runs, drawn with that agent's logo. */
  agentType?: string
  /** A single terminal's own title, shown in place of the count. */
  title?: string
  disabled?: boolean
  onPress: () => void
  onLongPress?: () => void
  /** A single terminal's own menu, behind its ⋮. */
  onMenu?: () => void
}) {
  const colors = useMobileColors()
  const styles = useThemedStyles(worktreeListRowStylesSheet)
  const t = useMobileTranslation()
  const label =
    title ||
    (count === 1
      ? t('components.worktreeListRow.terminal', 'Terminal')
      : t('components.worktreeListRow.terminals', '{{count}} terminals', { count }))
  return (
    <SessionLinePressable
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      onLongPress={onLongPress}
      style={[styles.terminalLine, onMenu && styles.terminalLineSession]}
    >
      {onMenu ? <SessionActivityDot active={false} /> : null}
      {agentType ? (
        <MobileAgentIcon agentId={agentType} size={16} />
      ) : (
        <SquareTerminal size={16} color={colors.textSecondary} strokeWidth={2} />
      )}
      <Text style={styles.terminalLineText} numberOfLines={1}>
        {label}
      </Text>
      {onMenu ? <SessionMoreButton title={label} onPress={onMenu} /> : null}
    </SessionLinePressable>
  )
}

function terminalRef(tab: WorkspaceTerminalTab): WorkspaceSessionRef {
  return { kind: 'terminal', paneKey: tab.paneKey, title: tab.title, agentType: tab.agentType }
}

/** What is open in the workspace, one tappable line each: every agent with its logo, then terminals. */
export function WorktreeOpenSessions({
  item,
  statusLive,
  isReadOnly,
  onAgentPress,
  onAgentLongPress,
  onTerminalPress,
  terminalTabs,
  onSessionAction
}: {
  item: Worktree
  statusLive?: boolean
  isReadOnly: boolean
  onAgentPress?: (paneKey: string) => void
  onAgentLongPress?: () => void
  onTerminalPress: () => void
  terminalTabs?: readonly WorkspaceTerminalTab[]
  onSessionAction?: OnWorkspaceSessionAction
}) {
  const sessionAction =
    isReadOnly || !onSessionAction
      ? undefined
      : (session: WorkspaceSessionRef, action: WorkspaceSessionAction) =>
          onSessionAction(item, session, action)
  const terminals = plainTerminalCount(item)
  // The host's own tab list, when it has one, says exactly which terminals are open.
  const listed = terminalTabs && onAgentPress ? unlistedTerminalTabs(item, terminalTabs) : null
  return (
    <>
      {item.agents && item.agents.length > 0 ? (
        <WorktreeAgentList
          agents={item.agents}
          unvisited={item.unread}
          statusLive={statusLive}
          isReadOnly={isReadOnly}
          onAgentPress={onAgentPress}
          onAgentLongPress={onAgentLongPress}
          fullList={true}
          botOwnerId={item.botOwner && !item.botOwner.released ? item.botOwner.botId : undefined}
          branch={
            item.workspaceKind === 'folder-workspace'
              ? undefined
              : item.branch.replace(/^refs\/heads\//, '') || undefined
          }
          onSessionAction={
            sessionAction &&
            ((agent, action) =>
              sessionAction(
                {
                  kind: 'agent',
                  paneKey: agent.paneKey,
                  title: agentSessionTitle(agent) ?? formatAgentTypeLabel(agent.agentType),
                  agentType: agent.agentType,
                  ...(agent.orcaSessionId ? { orcaSessionId: agent.orcaSessionId } : {})
                },
                action
              ))
          }
        />
      ) : null}
      {listed ? (
        listed.map((tab) => (
          <WorktreeTerminalLine
            key={tab.paneKey}
            count={1}
            title={tab.title}
            agentType={tab.agentType}
            disabled={isReadOnly}
            onPress={() => onAgentPress?.(tab.paneKey)}
            {...(sessionAction
              ? {
                  onLongPress: () => sessionAction(terminalRef(tab), 'menu'),
                  onMenu: () => sessionAction(terminalRef(tab), 'menu')
                }
              : {})}
          />
        ))
      ) : terminals > 0 ? (
        <WorktreeTerminalLine count={terminals} disabled={isReadOnly} onPress={onTerminalPress} />
      ) : null}
    </>
  )
}
