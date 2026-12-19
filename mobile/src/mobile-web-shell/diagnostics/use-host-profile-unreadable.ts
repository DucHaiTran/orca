import { useEffect } from 'react'
import { hostProfileUnreadableLine } from './shell-lifecycle-log'
import { recordShellLifecycleLine } from './shell-lifecycle-line-recorder'

// Profile failures preserve verified bundle bytes and retry the device store.
export function useHostProfileUnreadable(
  hostId: string,
  unreadable: boolean,
  reportFailure: (reason: 'host-profile-unreadable') => void
): void {
  useEffect(() => {
    if (unreadable) {
      console.warn('[web-shell] this host could not be read from the app store')
      reportFailure('host-profile-unreadable')
    }
  }, [reportFailure, unreadable])
  useEffect(() => {
    if (unreadable) {
      recordShellLifecycleLine(hostId, hostProfileUnreadableLine())
    }
  }, [hostId, unreadable])
}
