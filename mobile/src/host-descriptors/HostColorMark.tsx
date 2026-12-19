import { Text, View } from 'react-native'
import { type } from '../theme/mobile-theme'
import { useHostProfile } from '../host-catalog/use-host-profile'
import { useHostColor } from './host-colors'
import { useHostDisplay } from './use-host-display'

/** A computer's colored dot, beside a row's or header's text that names it. */
export function HostColorDot({ hostId, size = 7 }: { hostId: string; size?: number }) {
  const color = useHostColor(hostId)
  return (
    <View
      accessible={false}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }}
    />
  )
}

/** A computer's name in its color after its dot, e.g. on a bot row's line; no label: its paired name. */
export function HostColorChip({ hostId, label }: { hostId: string; label?: string }) {
  const color = useHostColor(hostId)
  const paired = useHostDisplay(useHostProfile(label === undefined ? hostId : '')).title
  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 0, maxWidth: '50%' }}
    >
      <HostColorDot hostId={hostId} />
      <Text style={{ ...type.meta, color, fontWeight: '600' }} numberOfLines={1}>
        {label ?? paired}
      </Text>
    </View>
  )
}
