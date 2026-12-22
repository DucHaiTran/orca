import { Text, View } from 'react-native'
import { TriangleAlert } from 'lucide-react-native'
import { radii, spacing, typography } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'

/** What a destructive confirm would lose or stop, set apart so it is read before the button. */
export function SheetWarning({ text, detail }: { text: string; detail?: string | null }) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  return (
    <View style={styles.box} accessibilityRole="alert">
      <TriangleAlert size={18} color={colors.statusAmberText} />
      <View style={styles.body}>
        <Text style={styles.text}>{text}</Text>
        {detail ? (
          <Text style={styles.detail} numberOfLines={2}>
            {detail}
          </Text>
        ) : null}
      </View>
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  box: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radii.control,
    backgroundColor: colors.sheetGroup
  },
  body: { flex: 1, minWidth: 0 },
  text: {
    fontSize: typography.bodySize,
    lineHeight: 20,
    fontWeight: '600',
    color: colors.statusAmberText
  },
  detail: {
    fontSize: typography.metaSize,
    lineHeight: 16,
    marginTop: spacing.xs,
    color: colors.textSecondary
  }
}))
