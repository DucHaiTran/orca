import { useEffect, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Trash2 } from 'lucide-react-native'
import { MobileImageViewer } from '../../../../files/media/presentation/MobileImageViewer'
import { ConfirmModal } from '../../../../components/sheets/ConfirmModal'
import { useMobileTranslation } from '../../../../i18n/use-mobile-translation'
import { hideShellRecentWhileMounted } from '../../../../mobile-web-shell/presentation/shell-recent-hide'
import { feedback, radii, spacing, typography } from '../../../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../../../theme/themed-styles'
import { useMobileColors } from '../../../../theme/use-mobile-color-scheme'
import type { MobileNativeChatImageSource } from '../../visual/mobile-native-chat-image-preview'
import { MobileImageViewerActions } from '../../visual/MobileImageViewerActions'
import { composerGalleryIndex } from './composer-image-gallery-position'
import type { PendingNativeChatImage } from './mobile-native-chat-image-attachment'
import { useMobileComposerImagePreview } from './use-mobile-composer-image-preview'

/** The composer's attached images full screen: swipe between them, see which one, remove it. */
export function ComposerImageGallery({
  images,
  startId,
  imageSource,
  labelOf,
  onRemove,
  onClose
}: {
  images: readonly PendingNativeChatImage[]
  startId: string
  imageSource: MobileNativeChatImageSource | undefined
  labelOf: (image: PendingNativeChatImage) => string
  onRemove?: (id: string) => void
  onClose: () => void
}) {
  const [shown, setShown] = useState(() => ({
    id: startId,
    index: Math.max(
      0,
      images.findIndex((image) => image.id === startId)
    )
  }))
  const index = composerGalleryIndex(
    images.map((image) => image.id),
    shown
  )
  const image = index === null ? undefined : images[index]
  const empty = image === undefined
  // The last one removed: nothing is left to show.
  useEffect(() => {
    if (empty) {
      onClose()
    }
  }, [empty, onClose])
  if (index === null || !image) {
    return null
  }
  const show = (to: number) => {
    const next = images[to]
    if (next) {
      setShown({ id: next.id, index: to })
    }
  }
  return (
    <GalleryImage
      image={image}
      imageSource={imageSource}
      label={labelOf(image)}
      position={images.length > 1 ? `${index + 1} / ${images.length}` : undefined}
      onPrevious={images.length > 1 ? (index > 0 ? () => show(index - 1) : null) : undefined}
      onNext={
        images.length > 1 ? (index < images.length - 1 ? () => show(index + 1) : null) : undefined
      }
      onRemove={
        onRemove
          ? () => {
              setShown({ id: image.id, index })
              onRemove(image.id)
            }
          : undefined
      }
      onClose={onClose}
    />
  )
}

function GalleryImage({
  image,
  imageSource,
  label,
  position,
  onPrevious,
  onNext,
  onRemove,
  onClose
}: {
  image: PendingNativeChatImage
  imageSource: MobileNativeChatImageSource | undefined
  label: string
  position: string | undefined
  onPrevious: (() => void) | null | undefined
  onNext: (() => void) | null | undefined
  onRemove: (() => void) | undefined
  onClose: () => void
}) {
  const t = useMobileTranslation()
  const colors = useMobileColors()
  const styles = useThemedStyles(stylesSheet)
  const { uri, onError } = useMobileComposerImagePreview(image, imageSource)
  const [confirming, setConfirming] = useState(false)
  return (
    <MobileImageViewer
      uri={uri}
      label={label}
      actions={MobileImageViewerActions}
      onPrevious={onPrevious}
      onNext={onNext}
      onError={onError}
      position={position}
      footer={
        <>
          <View ref={hideShellRecentWhileMounted} style={styles.marker} />
          {onRemove ? (
            <Pressable
              style={({ pressed }) => [
                styles.remove,
                pressed && { opacity: feedback.pressedOpacity }
              ]}
              onPress={() => setConfirming(true)}
              accessibilityRole="button"
            >
              <Trash2 size={18} color={colors.statusRed} strokeWidth={2} />
              <Text style={styles.removeText}>
                {t('chat.composerAttachments.removeImage', 'Remove image')}
              </Text>
            </Pressable>
          ) : null}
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
              onRemove?.()
            }}
          />
        </>
      }
      onClose={onClose}
    />
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  marker: { width: 0, height: 0 },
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
