import { ActivityIndicator, Pressable, Text, View } from 'react-native'
import { ChevronDown, ChevronUp, Crosshair, GitFork, type LucideIcon } from 'lucide-react-native'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { pressedStyle, radii, spacing, typography } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'

/** Go to HEAD, step along the selected commit's branch, and jump to fork points (long-press: newer). */
export function MobileGitGraphToolbar({
  busy,
  canHead,
  canStep,
  canFork,
  onHead,
  onNewer,
  onOlder,
  onForkPoint
}: {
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
  return (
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
  toolLabel: { color: colors.textPrimary, fontSize: typography.metaSize }
}))
