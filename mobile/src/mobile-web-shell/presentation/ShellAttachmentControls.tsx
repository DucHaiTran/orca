import { useEffect } from 'react'
import { Text, View } from 'react-native'
import { ComposerImageRemove } from '../../session/native-chat/composer/attachments/ComposerImageRemove'
import { spacing, typography } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import type { BridgeSafeAreaInsets } from '../bridge/page-geometry/bridge-safe-area-insets'
import type { ShellAttachments } from './use-shell-attachments'

// MobileImageViewer's round buttons, which the count lines up with.
const VIEWER_BUTTON = 44

/** "n / N" and Remove over an older desktop's composer image viewer, which has neither. */
export function ShellAttachmentControls({
  insets,
  attachments: { shown, watch, remove }
}: {
  insets: BridgeSafeAreaInsets
  attachments: ShellAttachments
}) {
  const styles = useThemedStyles(stylesSheet)
  useEffect(watch, [watch])
  if (shown.count === 0) {
    return null
  }
  return (
    <>
      {shown.count > 1 ? (
        <View
          style={[
            styles.position,
            { top: insets.top + spacing.sm, left: insets.left, right: insets.right }
          ]}
          pointerEvents="none"
        >
          <Text style={styles.positionText}>{`${shown.index + 1} / ${shown.count}`}</Text>
        </View>
      ) : null}
      <View
        style={[styles.footer, { bottom: insets.bottom + spacing.lg }]}
        pointerEvents="box-none"
      >
        <ComposerImageRemove onRemove={() => remove(shown.index, shown.count)} />
      </View>
    </>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  position: {
    position: 'absolute',
    height: VIEWER_BUTTON,
    alignItems: 'center',
    justifyContent: 'center'
  },
  positionText: {
    fontSize: typography.bodySize,
    fontWeight: '600',
    color: colors.textPrimary
  },
  footer: { position: 'absolute', left: 0, right: 0, alignItems: 'center' }
}))
