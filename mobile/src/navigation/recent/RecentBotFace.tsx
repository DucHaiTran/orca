import { lazy, Suspense } from 'react'
import { Text, View } from 'react-native'
import { parseBotAvatar } from '../../../../src/shared/bot-avatar'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import type { RecentBotLook } from './recent-relayed-status'

const RecentBotPicture = lazy(() => import('./RecentBotPicture'))

/** A bot's picture, or its emoji or initial until the picture's module has loaded. */
export function RecentBotFace({
  hostId,
  botId,
  name,
  look
}: {
  hostId: string
  botId: string
  name: string
  look: RecentBotLook
}) {
  return (
    <Suspense fallback={<BotLetter name={name} avatar={look.avatar} />}>
      <RecentBotPicture hostId={hostId} botId={botId} name={name} look={look} />
    </Suspense>
  )
}

function BotLetter({ name, avatar }: { name: string; avatar: string | null }) {
  const styles = useThemedStyles(stylesSheet)
  const parsed = parseBotAvatar(avatar)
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
