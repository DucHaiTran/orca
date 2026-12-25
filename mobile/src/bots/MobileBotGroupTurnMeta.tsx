import { Pressable, View } from 'react-native'
import { Reply } from 'lucide-react-native'
import type { NativeChatMessage } from '../../../src/shared/native-chat/native-chat-types'
import { useMobileTranslation } from '../i18n/use-mobile-translation'
import { MobileNativeChatMessageActions } from '../session/native-chat/transcript/message-actions/MobileNativeChatMessageActions'
import { MobileNativeChatMessageTime } from '../session/native-chat/transcript/messages/MobileNativeChatMessageTime'
import { stylesSheet } from '../session/native-chat/transcript/messages/mobile-native-chat-message-styles'
import { useThemedStyles } from '../theme/themed-styles'
import { useMobileColors } from '../theme/use-mobile-color-scheme'
import { groupStylesSheet } from './mobile-bot-group-styles'

/** Under a group turn that ended: its time, Reply, and the actions of what the bot said last. */
export function MobileBotGroupTurnMeta({
  botName,
  shown,
  timestamp,
  fontScale,
  onReply
}: {
  botName: string
  shown: readonly NativeChatMessage[]
  timestamp: number | null | undefined
  fontScale: number
  onReply: () => void
}): React.JSX.Element {
  const styles = useThemedStyles(groupStylesSheet)
  const messageStyles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const reply = shown.findLast((message) => message.role === 'assistant')
  return (
    <View
      style={[messageStyles.meta, styles.turnMeta, shown.length > 0 && styles.turnMetaUnderRow]}
    >
      <MobileNativeChatMessageTime timestamp={timestamp} fontScale={fontScale} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('bots.groups.replyToValue', 'Reply to {{value0}}', {
          value0: botName
        })}
        hitSlop={10}
        onPress={onReply}
        style={({ pressed }) => [styles.metaButton, pressed && styles.metaPressed]}
      >
        <Reply size={14} color={colors.textMuted} />
      </Pressable>
      {reply ? <MobileNativeChatMessageActions message={reply} style={styles.turnActions} /> : null}
    </View>
  )
}
