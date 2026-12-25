import { Pressable, Text, View } from 'react-native'
import {
  Copy,
  EyeOff,
  FolderInput,
  GitGraph,
  MoreHorizontal,
  Pin,
  PinOff,
  SquareArrowOutUpRight,
  X
} from 'lucide-react-native'
import { chatPaneKeySessionId } from '../../../../src/shared/agent-session/view/chat-pane-address'
import { MobileAgentIcon } from '../../components/icons/MobileAgentIcon'
import { SessionActivityDot } from '../../worktree/session-lines/SessionActivityDot'
import { RecentStatusDot } from './RecentStatusDot'
import { agentStateLabel } from '../../worktree/agent-lineage/agent-row-display'
import { RecentBotFace } from './RecentBotFace'
import { RecentRowMenu, type RecentRowMenuAction } from './RecentRowMenu'
import { useHostColor } from '../../host-descriptors/host-colors'
import { useRecentHostName } from './use-recent-host-name'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { useClipboardWriter } from '../../platform/clipboard/clipboard'
import { formatCommitTime } from '../../source-control/history/mobile-commit-time'
import { pressedStyle, spacing, typography } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import { closeActionLabel, closingKindOfLine } from '../../session/menu/close-words'
import { showToast } from '../../ui/components/Toast'
import { useSizeText, useStoredSize } from '../../session-sizes/use-session-size'
import { recentSizeTarget } from './recent-size-target'
import type { RecentSessionState } from './recent-open-panes'
import type { RecentRowStatus } from './recent-relayed-status'
import type { RecentLiveSession } from './recent-live-sessions'
import { KIND_ICON, kindLabel, recentSessionLabel, stampText } from './recent-screen-kind'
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
  /** The rows of the same session this one stands for, itself included. */
  merged?: readonly { entry: RecentScreen; recorded: boolean }[]
}

// The dot stays on the time's line; the size itself never splits.
const sizeAfterTime = (size: string) => `\u00a0· ${size.replaceAll(' ', '\u00a0')}`

function sessionIdOf(item: RecentItem): string | null {
  const paneKey = item.entry.paneKey
  if (!paneKey) {
    return null
  }
  return chatPaneKeySessionId(paneKey) ?? item.live?.agent?.orcaSessionId ?? paneKey
}

export function RecentScreenRow({
  item,
  status,
  turn,
  pinned,
  gone,
  session,
  offline,
  nowMs,
  expanded,
  onToggleMenu,
  onOpen,
  onOpenGraph,
  onRemove,
  onTogglePin,
  onSwipeClose,
  onSwipeForget,
  sessionTarget,
  sessionItems
}: {
  item: RecentItem
  status: RecentRowStatus
  /** When its agent's turn began, which is when its size is read again. */
  turn: number
  pinned: boolean
  /** Its workspace was deleted: a pin stays to say so, and only to be unpinned. */
  gone: boolean
  /** Whether its session is still open; absent while unknown. */
  session: RecentSessionState | undefined
  /** Its computer can't be reached: dimmed, and nothing that needs the computer is offered. */
  offline: boolean
  nowMs: number
  expanded: boolean
  onToggleMenu: () => void
  onOpen: () => void
  /** Absent where the row has no git branch of its own. */
  onOpenGraph?: () => void
  onRemove: () => void
  onTogglePin: () => void
  /** Asks to close the session on this computer; absent where a swipe has nothing to close. */
  onSwipeClose?: (computer: string) => void
  /** Asks to take a closed session's row out of the list; the session's history stays. */
  onSwipeForget?: () => void
  /** A session line's own menu items: resume, close and delete. */
  sessionTarget?: SessionMenuTarget
  sessionItems?: (target: SessionMenuTarget, ownerName: string | null) => SessionMenuItem[]
}) {
  const t = useMobileTranslation()
  const colors = useMobileColors()
  const styles = useThemedStyles(stylesSheet)
  const clipboard = useClipboardWriter()
  const unreachable = offline || gone
  const hostName = useRecentHostName(item.entry.hostId)
  const { entry, live } = item
  const agentType = live?.agent?.agentType ?? entry.agentType
  const Icon = KIND_ICON[entry.kind]
  const path = live?.path ?? entry.path
  const sized = recentSizeTarget(entry, live?.agent !== undefined)
  const size = useSizeText(sized, turn)
  const sessionId = useStoredSize(sized).size?.sessionId ?? sessionIdOf(item)
  const place = [entry.subtitle, hostName].filter(Boolean).join(' · ')
  const hostColor = useHostColor(entry.hostId)
  const botOwnerId =
    live?.botOwnerId ?? entry.botOwnerId ?? recentBotOwnerOf(entry.hostId, entry.targetId)
  const ownerName = useSessionBotOwnerName(entry.kind === 'bot' ? undefined : botOwnerId)
  const sessionLabel = unreachable ? undefined : recentSessionLabel(session, t)
  const spoken = [
    `${kindLabel(entry.kind, t)}: ${entry.title}`,
    place,
    sessionLabel ?? '',
    pinned ? t('recent.group.pinned', 'Pinned') : '',
    status.state && !unreachable ? agentStateLabel(status.state, t) : '',
    status.needsYou && !unreachable ? t('recent.itemsNeedYou', 'Items need you') : ''
  ]
    .filter(Boolean)
    .join(', ')
  const sessionMenu =
    !unreachable && sessionTarget && sessionItems ? sessionItems(sessionTarget, ownerName) : []
  const notes = sessionMenu.filter((menuItem) => menuItem.note)
  const copy = (text: string, done: string) => {
    void clipboard.writeText(text).then(
      () => showToast({ message: done, tone: 'success' }),
      () => showToast({ message: t('common.copyFailed', 'Could not copy') })
    )
  }
  const actions: RecentRowMenuAction[] = [
    ...(unreachable
      ? []
      : [
          {
            key: 'open',
            icon: SquareArrowOutUpRight,
            label: t('recent.open', 'Open'),
            onPress: onOpen
          }
        ]),
    ...(onOpenGraph && !unreachable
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
    {
      key: 'pin',
      icon: pinned ? PinOff : Pin,
      label: pinned ? t('recent.unpin', 'Unpin') : t('recent.pin', 'Pin'),
      onPress: onTogglePin
    },
    ...(item.recorded && !pinned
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
        accessibilityLabel: closeActionLabel(
          sessionTarget
            ? closingKindOfLine(sessionTarget, sessionTarget.botChat === true)
            : 'session',
          t
        ),
        icon: X,
        background: colors.statusRed,
        foreground: colors.onStatusRed,
        onPress: () => onSwipeClose(hostName)
      }
    : undefined
  const removeAction: SwipeRowAction | undefined =
    item.recorded && !pinned
      ? {
          label: t('recent.removeShort', 'Remove'),
          accessibilityLabel: t('recent.remove', 'Remove from recent'),
          icon: EyeOff,
          background: colors.textMuted,
          foreground: colors.onAccent,
          onPress: onRemove
        }
      : undefined
  const forgetAction: SwipeRowAction | undefined = onSwipeForget
    ? {
        label: t('recent.removeShort', 'Remove'),
        accessibilityLabel: t('recent.remove', 'Remove from recent'),
        icon: EyeOff,
        background: colors.textMuted,
        foreground: colors.onAccent,
        onPress: onSwipeForget
      }
    : undefined
  const leftAction = closeAction ?? forgetAction
  const slides = leftAction || removeAction
  return (
    <View style={[styles.card, expanded && styles.cardExpanded]}>
      <SwipeRowActions leading={removeAction} trailing={leftAction} runsOnRelease>
        {(guardPress, guardDragRelease) => (
          <View style={slides && (expanded ? styles.rowOverExpanded : styles.rowOver)}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={spoken}
              accessibilityState={{ disabled: unreachable }}
              onPress={unreachable ? undefined : guardPress(onOpen)}
              onLongPress={onToggleMenu}
              delayLongPress={400}
              style={({ pressed }) => [styles.row, pressed && !unreachable && pressedStyle]}
            >
              <View style={styles.dotSlot}>
                {unreachable ? null : status.state ? (
                  <RecentStatusDot state={status.state} />
                ) : live && !live.agent ? (
                  <SessionActivityDot active={false} />
                ) : null}
              </View>
              <View style={[styles.iconSlot, unreachable && styles.offline]}>
                {entry.kind === 'bot' && entry.botId ? (
                  <RecentBotFace
                    hostId={entry.hostId}
                    botId={entry.botId}
                    name={entry.title}
                    look={status.look ?? { avatar: entry.botAvatar ?? null }}
                  />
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
              <View style={[styles.body, unreachable && styles.offline]}>
                <View style={styles.titleLine}>
                  <Text style={styles.title} numberOfLines={1}>
                    {entry.title}
                  </Text>
                  {sessionLabel ? <Text style={styles.sessionTag}>{sessionLabel}</Text> : null}
                  {status.needsYou && !unreachable ? <View style={styles.needsYou} /> : null}
                  {pinned ? <Pin size={12} color={colors.textMuted} strokeWidth={2.2} /> : null}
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
                {gone ? (
                  <Text style={styles.subtitle} numberOfLines={1}>
                    {t('recent.gone', 'No longer on this computer')}
                  </Text>
                ) : entry.at > 0 ? (
                  // Two lines at most: on a narrow phone the size drops under the time, never over it.
                  <Text style={styles.stamp} numberOfLines={2}>
                    {`${stampText(entry.at)} · ${formatCommitTime(entry.at, nowMs, t)}${size ? sizeAfterTime(size) : ''}`}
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
        <RecentRowMenu
          hostId={entry.hostId}
          notes={notes}
          sized={sized}
          bot={
            entry.kind === 'bot' && entry.botId ? { id: entry.botId, name: entry.title } : undefined
          }
          facts={[path, sized?.kind === 'session' ? null : sessionId]}
          actions={actions}
        />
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
  // Opaque even while pressed, so an action shows only where the row has slid away.
  rowOver: { backgroundColor: colors.sheetSurface },
  rowOverExpanded: { backgroundColor: colors.sheetGroup },
  dotSlot: { width: 20, alignItems: 'center' },
  iconSlot: { width: 30, alignItems: 'center', marginRight: spacing.sm },
  offline: { opacity: 0.4 },
  body: { flex: 1, minWidth: 0 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { fontSize: 16, color: colors.textPrimary, fontWeight: '500', flexShrink: 1 },
  // The chat header's dot for the same thing; the session's own state is at the row's start.
  needsYou: {
    width: 8,
    height: 8,
    borderRadius: 4,
    flexShrink: 0,
    backgroundColor: colors.agentQuestion
  },
  sessionTag: {
    flexShrink: 0,
    fontSize: typography.metaSize,
    color: colors.textSecondary,
    backgroundColor: colors.bgRaised,
    borderRadius: 4,
    overflow: 'hidden',
    paddingHorizontal: 5,
    paddingVertical: 1
  },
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
  moreOpen: { backgroundColor: colors.bgRaised }
}))
