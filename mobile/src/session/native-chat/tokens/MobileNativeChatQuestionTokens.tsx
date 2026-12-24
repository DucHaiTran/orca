import { Text } from 'react-native'
import { formatContextTokenCount } from '../../../../../src/shared/native-chat/native-chat-context-usage-summary'
import type { NativeChatMessage } from '../../../../../src/shared/native-chat/native-chat-types'
import { useMobileTranslation } from '../../../i18n/use-mobile-translation'
import { spacing } from '../../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../../theme/themed-styles'
import { useNativeChatTextSettings } from '../preferences/native-chat-text-settings'
import { chatMetaType } from '../transcript/messages/mobile-native-chat-message-styles'
import { questionTokens } from './question-token-estimate'

/** "~320 tokens · 2 images" under a question: always an estimate, and images are only counted. */
export function MobileNativeChatQuestionTokens({
  message,
  fontScale
}: {
  message: NativeChatMessage
  fontScale: number
}): React.JSX.Element | null {
  const styles = useThemedStyles(stylesSheet)
  const t = useMobileTranslation()
  const { showTokens } = useNativeChatTextSettings()
  const { tokens, partial, images } = questionTokens(message)
  if (!showTokens || (tokens === 0 && images === 0)) {
    return null
  }
  const count = formatContextTokenCount(tokens)
  const words = [
    tokens === 0
      ? null
      : partial
        ? t('chat.tokens.questionAtLeast', 'over ~{{tokens}} tokens', { tokens: count })
        : t('chat.tokens.question', '~{{tokens}} tokens', { tokens: count }),
    images === 0
      ? null
      : images === 1
        ? t('chat.tokens.imageNotCounted', '1 image, not counted')
        : t('chat.tokens.imagesNotCounted', '{{images}} images, not counted', { images })
  ]
  return (
    <Text testID="question-tokens" style={[styles.words, chatMetaType(fontScale)]}>
      {words.filter(Boolean).join(' · ')}
    </Text>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  words: { color: colors.textMuted, fontVariant: ['tabular-nums'], marginTop: spacing.xs }
}))
