import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { MobileImageViewer } from '../../../../files/media/presentation/MobileImageViewer'
import { hideShellRecentWhileMounted } from '../../../../mobile-web-shell/presentation/shell-recent-hide'
import type { MobileNativeChatImageSource } from '../../visual/mobile-native-chat-image-preview'
import { MobileImageViewerActions } from '../../visual/MobileImageViewerActions'
import { ComposerImageRemove } from './ComposerImageRemove'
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
  const { uri, onError } = useMobileComposerImagePreview(image, imageSource)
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
          {onRemove ? <ComposerImageRemove onRemove={onRemove} /> : null}
        </>
      }
      onClose={onClose}
    />
  )
}

const styles = StyleSheet.create({ marker: { width: 0, height: 0 } })
