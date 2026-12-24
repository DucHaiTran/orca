import { Pressable, Text, View } from 'react-native'
import {
  Copy,
  EyeOff,
  FolderInput,
  GitGraph,
  MoreHorizontal,
  SquareArrowOutUpRight,
  X,
  type LucideIcon
} from 'lucide-react-native'
import { chatPaneKeySessionId } from '../../../../src/shared/agent-session/view/chat-pane-address'
import { MobileAgentIcon } from '../../components/icons/MobileAgentIcon'
import { SessionActivityDot } from '../../worktree/session-lines/SessionActivityDot'
import { RecentStatusDot } from './RecentStatusDot'
import { RecentBotFace } from './RecentBotFace'
import { HostCaption } from '../../host-descriptors/HostVersionText'
import { useHostColor } from '../../host-descriptors/host-colors'
import { useRecentHostName } from './use-recent-host-name'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { useClipboardWriter } from '../../platform/clipboard/clipboard'
import { formatCommitTime } from '../../source-control/history/mobile-commit-time'
import { pressedStyle, spacing, typography } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import { showToast } from '../../ui/components/Toast'
import { agentDotState } from '../../worktree/agent-lineage/agent-row-display'
import type { RuntimeWorktreeAgentRow } from '../../../../src/shared/worktree/catalog/runtime-worktree-contracts'
import type { RecentLiveSession } from './recent-live-sessions'
import { KIND_ICON, kindLabel } from './recent-screen-kind'
import type { RecentScreen } from './recent-screens'
import { recentBotOwnerOf } from './recent-repos'
import { SwipeRowActions, type SwipeRowAction } from '../../components/list/SwipeRowActions'
import { SessionBotBadge } from '../../worktree/session-lines/SessionBotBadge'
import {
  useSessionBotOwnerName,
  type SessionMenuItem,
  type SessionMenuTarget
} from '../../session/menu/use-session-menu-actions'

/** A row of the Recent list: what was opened here, or a session open on a host now. */
export type RecentItem = {
  entry: RecentScreen
  /** Opened on this device, so it can be removed from the list. */
  recorded: boolean
  live?: RecentLiveSession
}

const pad = (value: number) => String(value).padStart(2, '0')

function stampText(at: number): string {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}

function sessionIdOf(item: RecentItem): string | null {
  const paneKey = item.entry.paneKey
  if (!paneKey) {
    return null
  }
  return chatPaneKeySessionId(paneKey) ?? item.live?.agent?.orcaSessionId ?? paneKey
}

export function RecentScreenRow({
  item,
  agent,
  offline,
  nowMs,
  expanded,
  onToggleMenu,
  onOpen,
  onOpenGraph,
  onRemove,
  onSwipeClose,
  sessionTarget,
  sessionItems
}: {
  item: RecentItem
  /** The row's agent as a current list read has it, for its status. */
  agent?: RuntimeWorktreeAgentRow
  /** Its computer can't be reached: dimmed, and nothing that needs the computer is offered. */
  offline: boolean
  nowMs: number
  expanded: boolean
  onToggleMenu: () => void
  onOpen: () => void
  /** Absent where the row has no git branch of its own. */
  onOpenGraph?: () => void
  onRemove: () => void
  /** Asks to close the session on this computer; absent where a swipe has nothing to close. */
  onSwipeClose?: (computer: string) => void
  /** A session line's own menu items: resume, close and delete. */
  sessionTarget?: SessionMenuTarget
  sessionItems?: (target: SessionMenuTarget, ownerName: string | null) => SessionMenuItem[]
}) {
  const t = useMobileTranslation()
  const colors = useMobileColors()
  const styles = useThemedStyles(stylesSheet)
  const clipboard = useClipboardWriter()
  const hostName = useRecentHostName(item.entry.hostId)
  const { entry, live } = item
  const agentType = live?.agent?.agentType ?? entry.agentType
  const Icon = KIND_ICON[entry.kind]
  const path = live?.path ?? entry.path
  const sessionId = sessionIdOf(item)
  const place = [entry.subtitle, hostName].filter(Boolean).join(' · ')
  const hostColor = useHostColor(entry.hostId)
  const botOwnerId =
    live?.botOwnerId ?? entry.botOwnerId ?? recentBotOwnerOf(entry.hostId, entry.targetId)
  const ownerName = useSessionBotOwnerName(entry.kind === 'bot' ? undefined : botOwnerId)
  const sessionMenu =
    !offline && sessionTarget && sessionItems ? sessionItems(sessionTarget, ownerName) : []
  const notes = sessionMenu.filter((menuItem) => menuItem.note)
  const copy = (text: string, done: string) => {
    void clipboard.writeText(text).then(
      () => showToast({ message: done, tone: 'success' }),
      () => showToast({ message: t('common.copyFailed', 'Could not copy') })
    )
  }
  const actions: {
    key: string
    icon: LucideIcon
    label: string
    destructive?: boolean
    onPress: () => void
  }[] = [
    ...(offline
      ? []
      : [
          {
            key: 'open',
            icon: SquareArrowOutUpRight,
            label: t('recent.open', 'Open'),
            onPress: onOpen
          }
        ]),
    ...(onOpenGraph && !offline
      ? [
          {
            key: 'graph',
            icon: GitGraph,
            label: t('recent.openGitGraph', 'Open Git Graph'),
            onPress: onOpenGraph
          }
        ]
      : []),
    ...(path
      ? [
          {
            key: 'path',
            icon: FolderInput,
            label: t('common.copyPath', 'Copy path'),
            onPress: () => copy(path, t('common.pathCopied', 'Path copied'))
          }
        ]
      : []),
    ...(sessionId
      ? [
          {
            key: 'id',
            icon: Copy,
            label: t('recent.copySessionId', 'Copy session ID'),
            onPress: () => copy(sessionId, t('recent.sessionIdCopied', 'Session ID copied'))
          }
        ]
      : []),
    ...sessionMenu
      .filter((menuItem) => !menuItem.note)
      .map((menuItem) => ({
        key: menuItem.id,
        icon: menuItem.icon,
        label: menuItem.label,
        destructive: menuItem.destructive,
        onPress: menuItem.onPress
      })),
    ...(item.recorded
      ? [
          {
            key: 'remove',
            icon: EyeOff,
            label: t('recent.remove', 'Remove from recent'),
            onPress: onRemove
          }
        ]
      : [])
  ]
  const closeAction: SwipeRowAction | undefined = onSwipeClose
    ? {
        label: t('common.close', 'Close'),
        accessibilityLabel: t('session.menu.closeAction', 'Close session'),
        icon: X,
        background: colors.statusRed,
        foreground: colors.onStatusRed,
        onPress: () => onSwipeClose(hostName)
      }
    : undefined
  return (
    <View style={[styles.card, expanded && styles.cardExpanded]}>
      {/* A right swipe has nothing yet; it would be this row's `leading`. */}
      <SwipeRowActions trailing={closeAction} trailingAsks>
        {(guardPress, guardDragRelease) => (
          <View style={closeAction && (expanded ? styles.rowOverExpanded : styles.rowOver)}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${kindLabel(entry.kind, t)}: ${entry.title}${place ? `, ${place}` : ''}`}
              accessibilityState={{ disabled: offline }}
              onPress={offline ? undefined : guardPress(onOpen)}
              onLongPress={onToggleMenu}
              delayLongPress={400}
              style={({ pressed }) => [styles.row, pressed && !offline && pressedStyle]}
            >
              <View style={styles.dotSlot}>
                {offline ? null : agent ? (
                  <RecentStatusDot state={agentDotState(agent, nowMs)} />
                ) : live && !live.agent ? (
                  <SessionActivityDot active={false} />
                ) : null}
              </View>
              <View style={[styles.iconSlot, offline && styles.offline]}>
                {entry.kind === 'bot' && entry.botId ? (
                  <RecentBotFace name={entry.title} avatar={entry.botAvatar} />
                ) : agentType ? (
                  <MobileAgentIcon
                    agentId={agentType}
                    size={20}
                    codeMode={live?.agent?.codeMode ?? entry.codeMode}
                  />
                ) : (
                  <Icon
                    size={20}
                    color={entry.kind === 'files' ? colors.statusAmber : colors.textSecondary}
                    strokeWidth={2}
                  />
                )}
              </View>
              <View style={[styles.body, offline && styles.offline]}>
                <View style={styles.titleLine}>
                  <Text style={styles.title} numberOfLines={1}>
                    {entry.title}
                  </Text>
                  <SessionBotBadge botId={entry.kind === 'bot' ? undefined : botOwnerId} />
                </View>
                {place ? (
                  <Text style={styles.subtitle} numberOfLines={1}>
                    {entry.subtitle}
                    {hostName ? (
                      <Text style={[styles.hostName, { color: hostColor }]}>
                        {entry.subtitle ? ` · ${hostName}` : hostName}
                      </Text>
                    ) : null}
                  </Text>
                ) : null}
                {entry.at > 0 ? (
                  <Text style={styles.stamp} numberOfLines={1}>
                    {`${stampText(entry.at)} · ${formatCommitTime(entry.at, nowMs, t)}`}
                  </Text>
                ) : null}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('recent.more', 'More actions')}
                hitSlop={8}
                onPress={guardDragRelease(onToggleMenu)}
                style={({ pressed }) => [
                  styles.more,
                  expanded && styles.moreOpen,
                  pressed && pressedStyle
                ]}
              >
                <MoreHorizontal size={18} color={colors.textSecondary} />
              </Pressable>
            </Pressable>
          </View>
        )}
      </SwipeRowActions>
      {expanded ? (
        <View style={styles.menu}>
          <View style={styles.computer}>
            <HostCaption hostId={entry.hostId} />
          </View>
          {notes.map((note) => (
            <View key={note.id} style={styles.note}>
              <note.icon size={14} color={colors.skillToken} />
              <Text style={styles.noteText}>{note.label}</Text>
            </View>
          ))}
          {path || sessionId ? (
            <View style={styles.info}>
              {path ? (
                <Text style={styles.infoText} numberOfLines={2}>
                  {path}
                </Text>
              ) : null}
              {sessionId ? (
                <Text style={styles.infoText} numberOfLines={1}>
                  {sessionId}
                </Text>
              ) : null}
            </View>
          ) : null}
          <View style={styles.actions}>
            {actions.map(({ key, icon: ActionIcon, label, destructive, onPress }) => (
              <Pressable
                key={key}
                accessibilityRole="button"
                onPress={onPress}
                style={({ pressed }) => [styles.action, pressed && pressedStyle]}
              >
                <ActionIcon size={16} color={destructive ? colors.statusRed : colors.textPrimary} />
                <Text
                  style={[styles.actionText, destructive && { color: colors.statusRed }]}
                  numberOfLines={2}
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  card: { borderRadius: 12, marginBottom: 2 },
  cardExpanded: { backgroundColor: colors.sheetGroup },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingRight: spacing.xs,
    minHeight: 56
  },
  // Opaque even while pressed, so Close shows only where the row has slid away.
  rowOver: { backgroundColor: colors.sheetSurface },
  rowOverExpanded: { backgroundColor: colors.sheetGroup },
  dotSlot: { width: 20, alignItems: 'center' },
  iconSlot: { width: 30, alignItems: 'center', marginRight: spacing.sm },
  offline: { opacity: 0.4 },
  body: { flex: 1, minWidth: 0 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { fontSize: 16, color: colors.textPrimary, fontWeight: '500', flexShrink: 1 },
  note: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'flex-start',
    borderRadius: 8,
    backgroundColor: colors.skillTokenSurface,
    padding: spacing.sm,
    marginBottom: spacing.xs
  },
  noteText: { fontSize: 13, color: colors.textPrimary, flex: 1 },
  subtitle: { fontSize: 13, color: colors.textSecondary, marginTop: 1 },
  hostName: { fontWeight: '600' },
  stamp: {
    fontSize: 12,
    color: colors.textMuted,
    fontFamily: typography.monoFamily,
    marginTop: 2
  },
  more: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center'
  },
  moreOpen: { backgroundColor: colors.bgRaised },
  menu: { paddingHorizontal: spacing.sm, paddingBottom: spacing.sm },
  computer: { paddingHorizontal: spacing.sm, paddingBottom: spacing.xs },
  info: {
    borderRadius: 8,
    backgroundColor: colors.bgPanel,
    padding: spacing.sm,
    gap: 4,
    marginBottom: spacing.xs
  },
  infoText: { fontSize: 12, color: colors.textSecondary, fontFamily: typography.monoFamily },
  actions: { flexDirection: 'row', flexWrap: 'wrap' },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    flexBasis: '50%'
  },
  actionText: { fontSize: 14, color: colors.textPrimary, flexShrink: 1 }
}))
