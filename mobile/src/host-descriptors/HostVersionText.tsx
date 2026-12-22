import type { ReactNode } from 'react'
import { Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { useMobileTranslation } from '../i18n/use-mobile-translation'
import { useOfflineHosts } from '../navigation/recent/host-offline-status'
import { useRecentHostName } from '../navigation/recent/use-recent-host-name'
import { feedback, spacing, type } from '../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../theme/themed-styles'
import { hostVersionLabel } from './host-version-label'
import { useHostVersion } from './host-versions'

export function useHostVersionLabel(hostId: string | undefined): string | null {
  const t = useMobileTranslation()
  const version = useHostVersion(hostId)
  return version ? hostVersionLabel(version, t) : null
}

/** A computer's name with its Orca version after it. Short of room, the version is cut first. */
export function HostNameLine({
  hostId,
  children,
  style
}: {
  hostId: string
  /** The name: one Text with numberOfLines. */
  children: ReactNode
  style?: StyleProp<ViewStyle>
}) {
  return (
    <View style={[lineStyle, style]}>
      <View style={nameStyle}>{children}</View>
      <HostVersionText hostId={hostId} />
    </View>
  )
}

/** Which computer a menu acts on, and its Orca, at the menu's head. */
export function HostCaption({ hostId, center }: { hostId: string; center?: boolean }) {
  const styles = useThemedStyles(stylesSheet)
  const name = useRecentHostName(hostId)
  return name ? (
    <HostNameLine hostId={hostId} style={center && styles.center}>
      <Text style={styles.name} numberOfLines={1}>
        {name}
      </Text>
    </HostNameLine>
  ) : null
}

const lineStyle = {
  flexDirection: 'row',
  alignItems: 'baseline',
  gap: spacing.sm,
  minWidth: 0,
  flexShrink: 1
} as const
const nameStyle = { flexShrink: 0, maxWidth: '100%' } as const

/** The name and version as one run of text, for a title that takes only words. */
export function HostNameAndVersion({ hostId, name }: { hostId: string; name: string }) {
  return (
    <>
      {`${name}  `}
      <HostVersionText hostId={hostId} />
    </>
  )
}

/** Small and grey; dimmer while the computer is offline, when it is only what was last heard. */
export function HostVersionText({ hostId }: { hostId: string }) {
  const styles = useThemedStyles(stylesSheet)
  const label = useHostVersionLabel(hostId)
  const offline = hostId in useOfflineHosts()
  return label ? (
    <Text style={[styles.version, offline && styles.offline]} numberOfLines={1}>
      {label}
    </Text>
  ) : null
}

const stylesSheet = themedStyleSheet((colors) => ({
  version: { ...type.meta, color: colors.textMuted, flexShrink: 1, minWidth: 0 },
  name: { ...type.meta, fontWeight: '600', color: colors.textSecondary },
  center: { justifyContent: 'center' },
  offline: { opacity: feedback.disabledOpacity }
}))
