import { useContext, useSyncExternalStore } from 'react'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import { Ellipsis, GitFork, Pencil, type LucideIcon } from 'lucide-react-native'
import type { NativeChatMessage } from '../../../../../../src/shared/native-chat/native-chat-types'
import { nativeChatMessageCopyText } from '../../../../../../src/shared/native-chat/transcript/messages/native-chat-message-copy-text'
import {
  chatActionButton,
  chatActionIcon,
  MobileSourceCopyButton
} from '../../../../components/code-presentation/MobileSourceCopyButton'
import { pressedStyle } from '../../../../theme/mobile-theme'
import { useThemedStyles } from '../../../../theme/themed-styles'
import { useMobileColors } from '../../../../theme/use-mobile-color-scheme'
import { useMobileTranslation } from '../../../../i18n/use-mobile-translation'
import { isTransferableMobileImageBlock } from '../../composer/drafts/mobile-created-chat-draft'
import { MobileNativeChatForkContext } from '../../history/use-mobile-native-chat-fork'
import { stylesSheet } from '../messages/mobile-native-chat-message-styles'
import { MobileNativeChatRewindContext } from './mobile-native-chat-rewind-context'
import {
  MobileNativeChatRowOverlaysContext,
  type MobileNativeChatRowAction
} from './mobile-native-chat-row-overlays'

const NO_SUBSCRIBE = () => () => {}

/** Copy, Edit and Fork under a message, each only where it works, then ⋯ for what else the message offers. */
export function MobileNativeChatMessageActions({
  message,
  rewindable,
  style
}: {
  message: NativeChatMessage
  rewindable?: true
  style?: StyleProp<ViewStyle>
}): React.JSX.Element | null {
  const styles = useThemedStyles(stylesSheet)
  const t = useMobileTranslation()
  const { openActions, openRewind } = useContext(MobileNativeChatRowOverlaysContext)
  const rewind = useContext(MobileNativeChatRewindContext)
  const fork = useContext(MobileNativeChatForkContext)
  const forkOffer = useSyncExternalStore(
    fork?.subscribe ?? NO_SUBSCRIBE,
    () => fork?.offerFor(message) ?? 'hidden'
  )
  const own = message.role === 'user'
  const copyText = nativeChatMessageCopyText(message)
  const edits = own && rewindable === true && rewind?.eligibleItemIds.has(message.id) === true
  const forks = forkOffer === 'available' || forkOffer === 'disabled'
  const besideRow: MobileNativeChatRowAction[] = [
    'copyMessage',
    ...(edits ? (['editAndResend'] as const) : []),
    ...(forks ? (['fork'] as const) : [])
  ]
  // Without words, all the sheet could still do is send the images to a new chat.
  const hasMore =
    copyText.length > 0 ||
    (own && !edits && fork !== null && message.blocks.some(isTransferableMobileImageBlock))
  if (!hasMore && !edits && !forks) {
    return null
  }
  return (
    <View style={[styles.metaActions, style]}>
      {copyText.length > 0 ? (
        <MobileSourceCopyButton
          key={message.id}
          text={copyText}
          chatAction
          accessibilityLabel={t('chat.message.copyMessage', 'Copy message')}
        />
      ) : null}
      {edits ? (
        // Pressed while the agent works, it says why it can't edit yet.
        <RowAction
          icon={Pencil}
          label={t('common.edit', 'Edit')}
          dimmed={rewind?.disabledReason != null}
          onPress={() => openRewind(message.id)}
        />
      ) : null}
      {forks ? (
        <RowAction
          icon={GitFork}
          label={
            own
              ? t('chat.message.forkFromHere', 'Fork from here')
              : t('chat.message.forkFromResponse', 'Fork from this response')
          }
          disabled={forkOffer !== 'available'}
          onPress={() => fork?.fork(message)}
        />
      ) : null}
      {hasMore ? (
        <RowAction
          icon={Ellipsis}
          label={t('chat.message.moreActions', 'More actions')}
          onPress={() =>
            openActions(message, 'press', { besideRow, ...(rewindable ? { rewindable } : {}) })
          }
        />
      ) : null}
    </View>
  )
}

function RowAction({
  icon: Icon,
  label,
  dimmed = false,
  disabled = false,
  onPress
}: {
  icon: LucideIcon
  label: string
  dimmed?: boolean
  disabled?: boolean
  onPress: () => void
}): React.JSX.Element {
  const colors = useMobileColors()
  return (
    <Pressable
      style={({ pressed }) => [
        chatActionButton,
        (dimmed || disabled) && { opacity: 0.45 },
        pressed && pressedStyle
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
    >
      <Icon {...chatActionIcon} color={colors.textMuted} />
    </Pressable>
  )
}
