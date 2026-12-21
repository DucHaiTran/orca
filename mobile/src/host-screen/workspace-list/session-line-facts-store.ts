import { useSyncExternalStore } from 'react'
import type { SessionLineFacts, SessionLineFactsByPane } from './use-session-line-facts'

// Rows are memoized deep in the list, so they read their line's facts here instead of through props.
let facts: SessionLineFactsByPane = new Map()
let reloadNonce = 0
const listeners = new Set<() => void>()

function notify(): void {
  for (const listener of listeners) {
    listener()
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function publishSessionLineFacts(next: SessionLineFactsByPane): void {
  if (next !== facts) {
    facts = next
    notify()
  }
}

export function useSessionLineFact(paneKey: string): SessionLineFacts | undefined {
  return useSyncExternalStore(
    subscribe,
    () => facts.get(paneKey),
    () => undefined
  )
}

/** The host list's Refresh: reread the rows, their tabs and Agent history's titles. */
export function requestSessionLinesReload(): void {
  reloadNonce += 1
  notify()
}

export function useSessionLinesReloadNonce(): number {
  return useSyncExternalStore(
    subscribe,
    () => reloadNonce,
    () => 0
  )
}
