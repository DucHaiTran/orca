import { useHostProfile } from '../../host-catalog/use-host-profile'
import { useHostDisplay } from '../../host-descriptors/use-host-display'
import { useKnownHostName } from './host-offline-status'

/** The computer's name for a Recent row; a page has no profile of the other computers. */
export function useRecentHostName(hostId: string): string {
  const profile = useHostProfile(hostId)
  const display = useHostDisplay(profile).title
  const known = useKnownHostName(hostId)
  return profile ? display : (known ?? display)
}
