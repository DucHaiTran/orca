import type { ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import {
  ChevronDown,
  ChevronRight,
  EyeOff,
  FolderInput,
  GitGraph,
  History,
  MoreHorizontal,
  Pin,
  PinOff,
  type LucideIcon
} from 'lucide-react-native'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { useClipboardWriter } from '../../platform/clipboard/clipboard'
import { triggerMediumImpact } from '../../platform/haptics/haptics'
import { pressedStyle, spacing, typography } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { HostCaption } from '../../host-descriptors/HostVersionText'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import { showToast } from '../../ui/components/Toast'
import type { RecentRepoTarget } from './recent-repo-target'

/** A repo's header in Recent: folds its rows where it can, and has its own menu like a row's. */
export function RecentRepoHeader({
  label,
  count,
  folded,
  onToggle,
  expanded,
  onToggleMenu,
  target,
  hostIds,
  offline,
  onOpenGraph,
  onOpenHistory,
  onRemove,
  pinned,
  gone,
  onTogglePin,
  children
}: {
  label: string
  count: number
  /** Absent where the repo does not fold, as under By computer. */
  folded?: boolean
  onToggle?: () => void
  expanded: boolean
  onToggleMenu: () => void
  /** Where its Git Graph and Agent history open; null until a computer has listed the repo. */
  target: RecentRepoTarget | null
  /** The computers its rows are on. */
  hostIds: readonly string[]
  /** The target's computer can't be reached. */
  offline: boolean
  onOpenGraph: () => void
  onOpenHistory: () => void
  onRemove: () => void
  pinned: boolean
  /** Its computer no longer lists the repo. */
  gone: boolean
  onTogglePin: () => void
  children?: ReactNode
}) {
  const t = useMobileTranslation()
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const clipboard = useClipboardWriter()
  const Chevron = folded ? ChevronRight : ChevronDown
  const actions: { key: string; icon: LucideIcon; label: string; onPress: () => void }[] = [
    ...(target?.graph && !offline && !gone
      ? [
          {
            key: 'graph',
            icon: GitGraph,
            label: t('recent.openGitGraph', 'Open Git Graph'),
            onPress: onOpenGraph
          }
        ]
      : []),
    ...(target && !offline && !gone
      ? [
          {
            key: 'history',
            icon: History,
            label: t('recent.kind.agentHistory', 'Agent history'),
            onPress: onOpenHistory
          }
        ]
      : []),
    ...(target?.path
      ? [
          {
            key: 'path',
            icon: FolderInput,
            label: t('common.copyPath', 'Copy path'),
            onPress: () =>
              void clipboard.writeText(target.path ?? '').then(
                () =>
                  showToast({ message: t('common.pathCopied', 'Path copied'), tone: 'success' }),
                () => showToast({ message: t('common.copyFailed', 'Could not copy') })
              )
          }
        ]
      : []),
    {
      key: 'pin',
      icon: pinned ? PinOff : Pin,
      label: pinned ? t('recent.unpin', 'Unpin') : t('recent.pin', 'Pin'),
      onPress: onTogglePin
    },
    ...(pinned
      ? []
      : [
          {
            key: 'remove',
            icon: EyeOff,
            label: t('recent.removeRepo', 'Remove repo from recent'),
            onPress: onRemove
          }
        ])
  ]
  return (
    <View style={[styles.card, expanded && styles.cardExpanded]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        {...(onToggle ? { accessibilityState: { expanded: !folded } } : {})}
        onPress={onToggle ?? onToggleMenu}
        onLongPress={() => {
          triggerMediumImpact()
          onToggleMenu()
        }}
        delayLongPress={400}
        style={({ pressed }) => [styles.header, pressed && pressedStyle]}
      >
        {onToggle ? <Chevron size={16} color={colors.textSecondary} strokeWidth={2.2} /> : null}
        <Text style={[styles.name, !onToggle && styles.nameFlat]} numberOfLines={1}>
          {label}
        </Text>
        <Text style={styles.count}>{count}</Text>
        {pinned ? <Pin size={12} color={colors.textMuted} strokeWidth={2.2} /> : null}
        <View style={styles.spacer} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('recent.repoMore', 'Repo actions')}
          hitSlop={8}
          onPress={onToggleMenu}
          style={({ pressed }) => [
            styles.more,
            expanded && styles.moreOpen,
            pressed && pressedStyle
          ]}
        >
          <MoreHorizontal size={18} color={colors.textSecondary} />
        </Pressable>
      </Pressable>
      {expanded ? (
        <View style={styles.menu}>
          <View style={styles.computer}>
            {hostIds.map((hostId) => (
              <HostCaption key={hostId} hostId={hostId} />
            ))}
          </View>
          {target?.path ? (
            <Text style={styles.info} numberOfLines={2}>
              {target.path}
            </Text>
          ) : null}
          <View style={styles.actions}>
            {actions.map(({ key, icon: ActionIcon, label: actionLabel, onPress }) => (
              <Pressable
                key={key}
                accessibilityRole="button"
                onPress={onPress}
                style={({ pressed }) => [styles.action, pressed && pressedStyle]}
              >
                <ActionIcon size={16} color={colors.textPrimary} />
                <Text style={styles.actionText} numberOfLines={2}>
                  {actionLabel}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
      {gone ? (
        <Text style={styles.gone}>{t('recent.gone', 'No longer on this computer')}</Text>
      ) : null}
      {folded ? null : children}
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  card: { borderRadius: 12 },
  cardExpanded: { backgroundColor: colors.sheetGroup },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    borderRadius: 8
  },
  name: { fontSize: 15, fontWeight: '600', color: colors.textPrimary, flexShrink: 1 },
  nameFlat: { fontSize: 13, color: colors.textSecondary },
  count: { fontSize: 13, color: colors.textMuted },
  gone: { fontSize: 13, color: colors.textSecondary, paddingHorizontal: spacing.sm },
  spacer: { flex: 1 },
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
    fontSize: 12,
    color: colors.textSecondary,
    fontFamily: typography.monoFamily,
    borderRadius: 8,
    backgroundColor: colors.bgPanel,
    padding: spacing.sm,
    marginBottom: spacing.xs
  },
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
