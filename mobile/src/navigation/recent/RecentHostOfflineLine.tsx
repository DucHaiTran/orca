import { useEffect, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { CloudOff } from 'lucide-react-native'
import { LoadingSpinner } from '../../components/feedback/LoadingSpinner'
import { formatOfflineAsOfTime } from '../../components/host-connection/offline-as-of-time'
import { useHostColor } from '../../host-descriptors/host-colors'
import { useRecentHostName } from './use-recent-host-name'
import { useMobileTranslation, useMobileUiLocale } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { pressedStyle, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import { requestHostReconnect } from './host-offline-status'

// Long enough for one dial over Relay; the line goes away by itself once it connects.
const RECONNECT_SHOWN_MS = 10_000

/** An offline computer's line in Recent: since when, and Reconnect. */
export function RecentHostOfflineLine({
  hostId,
  since,
  named
}: {
  hostId: string
  since: number | null
  /** Off under the computer's own header, which names it. */
  named: boolean
}) {
  const t = useMobileTranslation()
  const locale = useMobileUiLocale()
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const name = useRecentHostName(hostId)
  const color = useHostColor(hostId)
  const [dialing, setDialing] = useState(false)
  useEffect(() => {
    if (!dialing) {
      return
    }
    const timer = setTimeout(() => setDialing(false), RECONNECT_SHOWN_MS)
    return () => clearTimeout(timer)
  }, [dialing])
  const offline =
    since === null
      ? t('recent.computer.offline', 'Offline')
      : t('recent.computer.offlineSince', 'Offline since {{time}}', {
          time: formatOfflineAsOfTime(since, t, locale)
        })
  return (
    <View style={styles.line} accessibilityLiveRegion="polite">
      <CloudOff size={16} color={colors.textMuted} />
      <Text style={styles.text}>
        {named ? <Text style={[styles.name, { color }]}>{`${name} · `}</Text> : null}
        {offline}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('recent.computer.reconnect', 'Reconnect {{name}}', { name })}
        accessibilityState={{ busy: dialing }}
        disabled={dialing}
        onPress={() => {
          triggerSelection()
          setDialing(true)
          requestHostReconnect(hostId)
        }}
        style={({ pressed }) => [styles.reconnect, pressed && pressedStyle]}
      >
        {dialing ? (
          <LoadingSpinner size={16} color={colors.textMuted} />
        ) : (
          <Text style={styles.reconnectText}>
            {t('hostScreen.hostScreenHeader.reconnect', 'Reconnect')}
          </Text>
        )}
      </Pressable>
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radii.control,
    backgroundColor: colors.sheetGroup,
    paddingLeft: spacing.md,
    marginVertical: spacing.xs
  },
  text: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    color: colors.textSecondary,
    paddingVertical: spacing.sm
  },
  name: { fontWeight: '600' },
  reconnect: {
    minHeight: 44,
    minWidth: 96,
    flexShrink: 0,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center'
  },
  reconnectText: { fontSize: 14, fontWeight: '600', color: colors.accentBlue }
}))
