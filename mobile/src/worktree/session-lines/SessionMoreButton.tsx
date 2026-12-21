import { Pressable } from 'react-native'
import { MoreVertical } from 'lucide-react-native'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'

const HIT_SLOP = { top: 8, bottom: 8, left: 6, right: 6 } as const

/** A session line's ⋮: the same menu a long press opens. */
export function SessionMoreButton({ title, onPress }: { title: string; onPress: () => void }) {
  const colors = useMobileColors()
  const styles = useThemedStyles(stylesSheet)
  const t = useMobileTranslation()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('components.worktreeListRow.sessionMenu', 'Actions for {{title}}', {
        title
      })}
      hitSlop={HIT_SLOP}
      onPress={(event) => {
        event.stopPropagation()
        onPress()
      }}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <MoreVertical size={18} color={colors.textSecondary} strokeWidth={2} />
    </Pressable>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  button: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center'
  },
  pressed: {
    backgroundColor: colors.translucentFill
  }
}))
