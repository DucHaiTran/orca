import { Pressable, Text } from 'react-native'
import { ChevronRight } from 'lucide-react-native'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import { spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { HostColorDot } from '../../host-descriptors/HostColorMark'
import { useHostColor } from '../../host-descriptors/host-colors'
import { useHostDisplay } from '../../host-descriptors/use-host-display'
import { useHostProfile } from '../../host-catalog/use-host-profile'

/** A computer's section: its color and the name it was paired under; a tap opens its page. */
export function RecentComputerHeader({
  hostId,
  onOpen
}: {
  hostId: string
  onOpen: (hostId: string) => void
}) {
  const t = useMobileTranslation()
  const styles = useThemedStyles(stylesSheet)
  const name = useHostDisplay(useHostProfile(hostId)).title || hostId
  const color = useHostColor(hostId)
  const colors = useMobileColors()
  return (
    <Pressable
      style={({ pressed }) => [styles.header, pressed && styles.pressed]}
      onPress={() => onOpen(hostId)}
      accessibilityRole="button"
      accessibilityLabel={t('recent.computer.open', 'Open {{name}}', { name })}
    >
      <HostColorDot hostId={hostId} size={9} />
      <Text style={[styles.name, { color }]} numberOfLines={1}>
        {name}
      </Text>
      <ChevronRight size={16} color={colors.textSecondary} />
    </Pressable>
  )
}

const stylesSheet = themedStyleSheet(() => ({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.lg
  },
  pressed: { opacity: 0.6 },
  name: { fontSize: 15, fontWeight: '700', flexShrink: 1 }
}))
