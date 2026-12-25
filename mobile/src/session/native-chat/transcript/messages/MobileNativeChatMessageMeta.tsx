import { useContext } from 'react'
import { Pressable, View } from 'react-native'
import type { NativeChatMessage } from '../../../../../../src/shared/native-chat/native-chat-types'
import { deriveNativeChatRowContent } from '../../../../../../src/shared/native-chat/transcript/row-content/native-chat-row-content'
import { MobileNativeChatMessageActions } from '../message-actions/MobileNativeChatMessageActions'
import { MobileNativeChatRowOverlaysContext } from '../message-actions/mobile-native-chat-row-overlays'
import { useMobileTranslation } from '../../../../i18n/use-mobile-translation'
import { MobileNativeChatQuestionTokens } from '../../tokens/MobileNativeChatQuestionTokens'
import { stylesSheet } from './mobile-native-chat-message-styles'
import { useThemedStyles } from '../../../../theme/themed-styles'

/** The actions under your own message, beside its token estimate, and under a settled reply. Interim and
 *  live replies show nothing; screen readers get a "More actions" button there. */
export function MobileNativeChatMessageMeta({
  message,
  rewindable,
  screenReaderOnly = false,
  ownLead,
  fontScale
}: {
  message: NativeChatMessage
  rewindable?: true
  screenReaderOnly?: boolean
  ownLead?: React.ReactNode
  fontScale: number
}): React.JSX.Element | null {
  const styles = useThemedStyles(stylesSheet)
  const t = useMobileTranslation()
  const { openActions } = useContext(MobileNativeChatRowOverlaysContext)
  if (message.role === 'user') {
    return (
      <View style={styles.ownMeta}>
        {ownLead}
        <MobileNativeChatQuestionTokens message={message} fontScale={fontScale} />
        <MobileNativeChatMessageActions message={message} rewindable={rewindable} />
      </View>
    )
  }
  const content = deriveNativeChatRowContent(message.blocks)
  if (!content.hasText && !content.hasImages) {
    // A row of tool work alone says nothing to act on; an image or visual reply still has ⋯.
    return null
  }
  return screenReaderOnly ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('chat.message.moreActions', 'More actions')}
      onPress={() => openActions(message, 'press')}
      style={styles.screenReaderOnly}
    />
  ) : (
    <MobileNativeChatMessageActions message={message} />
  )
}
