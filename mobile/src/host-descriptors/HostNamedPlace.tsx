import { Text } from 'react-native'
import { useHostColor } from './host-colors'

/** Where a row runs, its computer's name last and in that computer's color. */
export function HostNamedPlace(props: { hostId: string; lead: string; computer: string | null }) {
  const color = useHostColor(props.hostId)
  return (
    <>
      {props.lead}
      {props.computer ? (
        <Text style={{ color, fontWeight: '600' }}>
          {props.lead ? ` · ${props.computer}` : props.computer}
        </Text>
      ) : null}
    </>
  )
}
