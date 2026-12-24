import { useEffect } from 'react'
import { askForStatuses } from './host-offline-status'

const RENEW_MS = 20_000

/** In a page, has the app read the rows' status on the other computers while Recent is open. */
export function useAskForStatuses(visible: boolean): void {
  useEffect(() => {
    if (!visible) {
      return
    }
    askForStatuses(true)
    const timer = setInterval(() => askForStatuses(true), RENEW_MS)
    return () => {
      clearInterval(timer)
      askForStatuses(false)
    }
  }, [visible])
}
