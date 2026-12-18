import { Pressable } from 'react-native'
import { X } from 'lucide-react-native'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'

const HIT_SLOP = { top: 8, bottom: 8, left: 6, right: 6 } as const

/** A session line's close button; the caller asks before anything closes. */
export function SessionCloseButton({ title, onPress }: { title: string; onPress: () => void }) {
  const colors = useMobileColors()
  const styles = useThemedStyles(stylesSheet)
  const t = useMobileTranslation()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('components.worktreeListRow.closeSession', 'Close {{title}}', {
        title
      })}
      hitSlop={HIT_SLOP}
      onPress={(event) => {
        event.stopPropagation()
        onPress()
      }}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <X size={14} color={colors.textMuted} strokeWidth={2} />
    </Pressable>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  button: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center'
  },
  pressed: {
    backgroundColor: colors.translucentFill
  }
}))
