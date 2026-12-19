import { Text, View } from 'react-native'
import { parseBotAvatar } from '../../../../src/shared/bot-avatar'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'

// The bot's emoji or initial, as its avatar draws a bot with no picture; the mascot art would load into the list's chunk.
export function RecentBotFace({ name, avatar }: { name: string; avatar: string | undefined }) {
  const styles = useThemedStyles(stylesSheet)
  const parsed = parseBotAvatar(avatar ?? null)
  const text =
    parsed?.kind === 'emoji' ? parsed.emoji : (Array.from(name.trim())[0] ?? '?').toUpperCase()
  return (
    <View style={styles.tile}>
      <Text style={styles.letter}>{text}</Text>
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  tile: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bgRaised
  },
  letter: { color: colors.textSecondary, fontWeight: '600', fontSize: 14 }
}))
