import { Text, View } from 'react-native'
import { Bot } from 'lucide-react-native'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { useSessionBotOwnerName } from '../../session/menu/use-session-menu-actions'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'

/** A bot's mark and name on a session the bot owns, as the bot workspace badge means. */
export function SessionBotBadge({ botId }: { botId: string | undefined }) {
  const name = useSessionBotOwnerName(botId)
  const colors = useMobileColors()
  const styles = useThemedStyles(stylesSheet)
  const t = useMobileTranslation()
  if (!name) {
    return null
  }
  return (
    <View
      style={styles.badge}
      accessibilityLabel={t('recent.botOwned', 'Bot session: {{bot}}', { bot: name })}
    >
      <Bot size={11} color={colors.skillToken} strokeWidth={2.2} />
      <Text style={styles.text} numberOfLines={1}>
        {name}
      </Text>
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
    backgroundColor: colors.skillTokenSurface,
    maxWidth: 110,
    flexShrink: 1
  },
  text: { fontSize: 11, fontWeight: '600', color: colors.skillToken, flexShrink: 1 }
}))
