import { useState } from 'react'
import { Pressable, Text } from 'react-native'
import { Trash2 } from 'lucide-react-native'
import { ConfirmModal } from '../../../../components/sheets/ConfirmModal'
import { useMobileTranslation } from '../../../../i18n/use-mobile-translation'
import { feedback, radii, spacing, typography } from '../../../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../../../theme/themed-styles'
import { useMobileColors } from '../../../../theme/use-mobile-color-scheme'

/** Takes a previewed image off the message, after a confirm. */
export function ComposerImageRemove({ onRemove }: { onRemove: () => void }) {
  const t = useMobileTranslation()
  const colors = useMobileColors()
  const styles = useThemedStyles(stylesSheet)
  const [confirming, setConfirming] = useState(false)
  return (
    <>
      <Pressable
        style={({ pressed }) => [styles.remove, pressed && { opacity: feedback.pressedOpacity }]}
        onPress={() => setConfirming(true)}
        accessibilityRole="button"
      >
        <Trash2 size={18} color={colors.statusRed} strokeWidth={2} />
        <Text style={styles.removeText}>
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
