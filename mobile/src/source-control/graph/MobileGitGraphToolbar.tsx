import { ActivityIndicator, Pressable, Text, View } from 'react-native'
import {
  ChevronDown,
  ChevronUp,
  Crosshair,
  GitBranch,
  GitFork,
  type LucideIcon
} from 'lucide-react-native'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { pressedStyle, radii, spacing, typography } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'

/** The branch filter and commit count, then go to HEAD, step along the selected commit's branch,
 *  and jump to fork points (long-press: newer). */
export function MobileGitGraphToolbar({
  filter,
  commits,
  onOpenFilter,
  busy,
  canHead,
  canStep,
  canFork,
  onHead,
  onNewer,
  onOlder,
  onForkPoint
}: {
  /** The full ref the graph is filtered to; null for all branches. */
  filter: string | null
  commits: { count: number; more: boolean } | null
  onOpenFilter: () => void
  busy: boolean
  canHead: boolean
  canStep: boolean
  canFork: boolean
  onHead: () => void
  onNewer: () => void
  onOlder: () => void
  onForkPoint: (older: boolean) => void
}) {
  const t = useMobileTranslation()
  const colors = useMobileColors()
  const styles = useThemedStyles(stylesSheet)
  const filterLabel = filter
    ? filter.replace(/^refs\/(heads|remotes)\//, '')
    : t('sourceControl.gitGraph.allBranches', 'All branches')
  const countLabel = !commits
    ? null
    : commits.more
      ? t('sourceControl.gitGraph.commitCountMore', '{{count}}+ commits', { count: commits.count })
      : t('sourceControl.gitGraph.commitCount', '{{count}} commits', { count: commits.count })
  return (
    <View>
      <View style={styles.filterRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(
            'sourceControl.gitGraph.branchFilterLabel',
            'Branch filter: {{name}}',
            {
              name: filterLabel
            }
          )}
          onPress={onOpenFilter}
          style={({ pressed }) => [styles.filterButton, pressed && pressedStyle]}
        >
          <GitBranch size={15} color={colors.textPrimary} strokeWidth={2.1} />
          <Text style={styles.filterLabel} numberOfLines={1}>
            {filterLabel}
          </Text>
          <ChevronDown size={14} color={colors.textSecondary} strokeWidth={2.1} />
        </Pressable>
        {countLabel ? (
          <Text style={styles.count} numberOfLines={1}>
            {countLabel}
          </Text>
        ) : null}
      </View>
      <View style={styles.toolbar}>
        <ToolButton
          icon={Crosshair}
          label={t('sourceControl.gitGraph.head', 'HEAD')}
          onPress={onHead}
          disabled={!canHead}
        />
        <ToolButton
          icon={ChevronUp}
          label={t('sourceControl.gitGraph.newer', 'Newer')}
          onPress={onNewer}
          disabled={!canStep}
        />
        <ToolButton
          icon={ChevronDown}
          label={t('sourceControl.gitGraph.older', 'Older')}
          onPress={onOlder}
          disabled={!canStep}
        />
        <ToolButton
          icon={GitFork}
          label={t('sourceControl.gitGraph.forkPoint', 'Fork point')}
          onPress={() => onForkPoint(true)}
          onLongPress={() => onForkPoint(false)}
          disabled={!canFork}
        />
        {busy ? <ActivityIndicator size="small" color={colors.textSecondary} /> : null}
      </View>
    </View>
  )
}

/** Under the last row: a spinner while the next page loads, or a retry after it failed. */
export function MobileGitGraphListFooter({
  state,
  onRetry
}: {
  state: 'idle' | 'loading' | 'error'
  onRetry: () => void
}) {
  const t = useMobileTranslation()
  const colors = useMobileColors()
  const styles = useThemedStyles(stylesSheet)
  if (state === 'loading') {
    return <ActivityIndicator style={styles.footer} size="small" color={colors.textSecondary} />
  }
  if (state !== 'error') {
    return null
  }
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onRetry}
      style={({ pressed }) => [styles.footer, pressed && pressedStyle]}
    >
      <Text style={styles.footerText}>
        {t('sourceControl.commits.loadMoreFailed', 'Retry loading commits')}
      </Text>
    </Pressable>
  )
}

function ToolButton({
  icon: Icon,
  label,
  onPress,
  onLongPress,
  disabled
}: {
  icon: LucideIcon
  label: string
  onPress: () => void
  onLongPress?: () => void
  disabled?: boolean
}) {
  const colors = useMobileColors()
  const styles = useThemedStyles(stylesSheet)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.toolButton,
        pressed && pressedStyle,
        disabled && styles.toolDisabled
      ]}
    >
      <Icon size={16} color={colors.textPrimary} strokeWidth={2.1} />
      <Text style={styles.toolLabel} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xs
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    minHeight: 32,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.control,
    backgroundColor: colors.bgRaised
  },
  filterLabel: {
    flexShrink: 1,
    color: colors.textPrimary,
    fontSize: typography.metaSize + 1,
    fontWeight: '600'
  },
  count: { marginLeft: 'auto', color: colors.textMuted, fontSize: typography.metaSize },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm
  },
  toolButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radii.control,
    backgroundColor: colors.bgRaised
  },
  toolDisabled: { opacity: 0.4 },
  footer: { paddingVertical: spacing.lg, alignItems: 'center' },
  footerText: { color: colors.textSecondary, fontSize: typography.metaSize },
  toolLabel: { color: colors.textPrimary, fontSize: typography.metaSize }
}))
