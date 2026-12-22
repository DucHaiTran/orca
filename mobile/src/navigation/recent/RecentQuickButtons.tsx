import { Pressable, Text, View } from 'react-native'
import { Trash2 } from 'lucide-react-native'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { HOME_TAB_ICONS } from '../../home/tabs/home-tab-icons'
import { pressedStyle, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'

export type RecentJump = 'feed' | 'agents' | 'bots'

/** Home's tabs a tap away, and Clear; jumps wait for the sheet to close. */
export function RecentQuickButtons({
  onJump,
  onClear
}: {
  onJump: (jump: RecentJump) => void
  onClear: (() => void) | undefined
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const jumps: { id: RecentJump; label: string }[] = [
    { id: 'feed', label: t('recent.home', 'Home') },
    { id: 'agents', label: t('home.tabs.agents', 'Agents') },
    { id: 'bots', label: t('home.tabs.bots', 'Bots') }
  ]
  return (
    <View style={styles.quickRow}>
      {jumps.map(({ id, label }) => {
        const Icon = HOME_TAB_ICONS[id]
        return (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={() => onJump(id)}
            style={({ pressed }) => [styles.quickButton, pressed && pressedStyle]}
          >
            <Icon size={18} color={colors.textPrimary} active={false} />
            <Text style={styles.quickLabel} numberOfLines={1}>
              {label}
            </Text>
          </Pressable>
        )
      })}
      {onClear ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('recent.clearTitle', 'Clear Recent?')}
          onPress={onClear}
          style={({ pressed }) => [styles.quickButton, styles.quickClear, pressed && pressedStyle]}
        >
          <Trash2 size={18} color={colors.textSecondary} strokeWidth={2} />
        </Pressable>
      ) : null}
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  quickRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md
  },
  quickButton: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderRadius: radii.control,
    backgroundColor: colors.sheetGroup,
    paddingHorizontal: spacing.sm
  },
  // `flex: 0` shrinks to nothing in a page, which pushed the button off the edge.
  quickClear: { flexGrow: 0, flexShrink: 0, flexBasis: 48 },
  quickLabel: { fontSize: 14, fontWeight: '600', color: colors.textPrimary, flexShrink: 1 }
}))
