import { useState } from 'react'
import { Pressable, Text } from 'react-native'
import { Trash2 } from 'lucide-react-native'
import { ConfirmModal } from '../../../../components/sheets/ConfirmModal'
import { useMobileTranslation } from '../../../../i18n/use-mobile-translation'
import { feedback, radii, spacing, typography } from '../../../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../../../theme/themed-styles'
import { useMobileColors } from '../../../../theme/use-mobile-color-scheme'
import { fillInTint } from '../../../../theme/fill-in-tint'

/** Takes a previewed image off the message, after a confirm. */
export function ComposerImageRemove({
  onRemove,
  onExplainFillIn
}: {
  onRemove: () => void
  /** Set where the app draws it for a page without one: yellow, and holding it says why. */
  onExplainFillIn?: () => void
}) {
  const t = useMobileTranslation()
  const colors = useMobileColors()
  const styles = useThemedStyles(stylesSheet)
  const tint = onExplainFillIn ? fillInTint(colors) : null
  const [confirming, setConfirming] = useState(false)
  return (
    <>
      <Pressable
        style={({ pressed }) => [
          styles.remove,
          tint && { borderWidth: 1, borderColor: tint.border, backgroundColor: tint.pill },
          pressed && { opacity: feedback.pressedOpacity }
        ]}
        onPress={() => setConfirming(true)}
        onLongPress={onExplainFillIn}
        accessibilityRole="button"
      >
        <Trash2 size={18} color={tint?.color ?? colors.statusRed} strokeWidth={2} />
        <Text style={[styles.removeText, tint && { color: tint.color }]}>
          {t('chat.composerAttachments.removeImage', 'Remove image')}
        </Text>
      </Pressable>
      <ConfirmModal
        visible={confirming}
        title={t('chat.composerAttachments.removeImageTitle', 'Remove this image?')}
        message={t(
          'chat.composerAttachments.removeImageMessage',
          'It is taken off this message. The file itself is kept.'
        )}
        confirmLabel={t('chat.composerAttachments.removeImageConfirm', 'Remove')}
        destructive
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false)
          onRemove()
        }}
      />
    </>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  remove: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised
  },
  removeText: { fontSize: typography.bodySize, fontWeight: '600', color: colors.statusRed }
}))
