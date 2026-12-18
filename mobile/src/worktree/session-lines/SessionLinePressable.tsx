import { useState, type ReactNode } from 'react'
import { Pressable, type StyleProp, type ViewStyle } from 'react-native'
import { triggerMediumImpact } from '../../platform/haptics/haptics'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'

/** A session line under a workspace: a clear fill on tap and a stronger one while a long press opens its menu. */
export function SessionLinePressable({
  onPress,
  onLongPress,
  disabled,
  accessibilityLabel,
  style,
  children
}: {
  onPress: () => void
  onLongPress?: () => void
  disabled?: boolean
  accessibilityLabel?: string
  style?: StyleProp<ViewStyle>
  children: ReactNode
}) {
  const styles = useThemedStyles(stylesSheet)
  const [held, setHeld] = useState(false)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={(event) => {
        event.stopPropagation()
        onPress()
      }}
      onLongPress={
        onLongPress
          ? () => {
              setHeld(true)
              triggerMediumImpact()
              onLongPress()
            }
          : undefined
      }
      onPressOut={() => setHeld(false)}
      delayLongPress={400}
      style={({ pressed }) => [styles.line, style, pressed && styles.pressed, held && styles.held]}
    >
      {children}
    </Pressable>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  line: {
    borderRadius: 8,
    marginHorizontal: -6,
    paddingHorizontal: 6,
    // Always bordered, so the held outline does not shift the line.
    borderWidth: 1,
    borderColor: 'transparent'
  },
  pressed: {
    backgroundColor: colors.translucentFill
  },
  held: {
    backgroundColor: colors.skillTokenSurface,
    borderColor: colors.skillToken
  }
}))
