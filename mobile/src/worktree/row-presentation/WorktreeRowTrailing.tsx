import { Pressable, Text, View } from 'react-native'
import { Folder, GitGraph, History, SquareTerminal, type LucideIcon } from 'lucide-react-native'
import { chatPaneKeySessionId } from '../../../../src/shared/agent-session/view/chat-pane-address'
import type { WorktreeQuickScreen } from '../../host-screen/workspace-actions/use-open-worktree-screen'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { pressedStyle } from '../../theme/mobile-theme'
import { useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { Worktree } from '../workspace-list/workspace-list-types'
import { WorktreeAgentList } from '../agent-lineage/presentation/WorktreeAgentList'
import type { WorkspaceTerminalTab } from '../../host-screen/workspace-list/use-workspace-terminal-tabs'
import { worktreeListRowStylesSheet } from './worktree-list-row-styles'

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
  onQuickOpen
}: {
  quickScreens?: readonly WorktreeQuickScreen[]
  onQuickOpen: (screen: WorktreeQuickScreen) => void
}) {
  const colors = useMobileColors()
  const styles = useThemedStyles(worktreeListRowStylesSheet)
  const t = useMobileTranslation()
  const offered = QUICK_ORDER.filter((screen) => quickScreens?.includes(screen))
  if (offered.length === 0) {
    return null
  }
  const quickLabel = (screen: WorktreeQuickScreen) =>
    screen === 'files'
      ? t('components.worktreeListRow.openFiles', 'Files')
      : screen === 'gitGraph'
        ? t('components.worktreeListRow.openGitGraph', 'Git Graph')
        : t('components.worktreeListRow.openAgentHistory', 'Agent history')
  return (
    <View style={styles.rowTrailing}>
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
  onPress
}: {
  count: number
  /** A single terminal's own title, shown in place of the count. */
  title?: string
  disabled?: boolean
  onPress: () => void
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
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={(event) => {
        event.stopPropagation()
        onPress()
      }}
      style={({ pressed }) => [styles.terminalLine, pressed && pressedStyle]}
    >
      <SquareTerminal size={16} color={colors.textSecondary} strokeWidth={2} />
      <Text style={styles.terminalLineText} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  )
}

/** What is open in the workspace, one tappable line each: every agent with its logo, then terminals. */
export function WorktreeOpenSessions({
  item,
  statusLive,
  isReadOnly,
  onAgentPress,
  onAgentLongPress,
  onTerminalPress,
  terminalTabs
}: {
  item: Worktree
  statusLive?: boolean
  isReadOnly: boolean
  onAgentPress?: (paneKey: string) => void
  onAgentLongPress?: () => void
  onTerminalPress: () => void
  terminalTabs?: readonly WorkspaceTerminalTab[]
}) {
  const terminals = plainTerminalCount(item)
  const listed = terminalTabs && terminalTabs.length > 0 && onAgentPress ? terminalTabs : null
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
        />
      ) : null}
      {listed ? (
        listed.map((tab) => (
          <WorktreeTerminalLine
            key={tab.paneKey}
            count={1}
            title={tab.title}
            disabled={isReadOnly}
            onPress={() => onAgentPress?.(tab.paneKey)}
          />
        ))
      ) : terminals > 0 ? (
        <WorktreeTerminalLine count={terminals} disabled={isReadOnly} onPress={onTerminalPress} />
      ) : null}
    </>
  )
}
