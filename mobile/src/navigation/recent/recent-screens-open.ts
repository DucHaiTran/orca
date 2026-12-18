import { useSyncExternalStore } from 'react'

// One Recent list per app, mounted at the root; top bars only ask it to open.
let open = false
const listeners = new Set<() => void>()

function setOpen(next: boolean): void {
  open = next
  for (const listener of listeners) {
    listener()
  }
}

export const openRecentScreens = (): void => setOpen(true)
export const closeRecentScreens = (): void => setOpen(false)

export function useRecentScreensOpen(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => open
  )
}
