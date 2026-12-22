import { CALM_STATUS_REVEAL_DELAY_MS } from '../../../../src/shared/remote-runtime/connection-status/calm-status-reveal'
import type { ConnectionState } from '../../transport/connection/connection-state'

// A first dial can be slow over Relay, and nothing has shown the computer was up.
export const HOST_FIRST_DIAL_GRACE_MS = 10_000

export type HostOfflineTrack = {
  /** When this outage was first seen; null while connected or never dialed. */
  downSince: number | null
  /** Past the grace: Recent dims the computer until it connects again. */
  offline: boolean
}

export const HOST_ONLINE: HostOfflineTrack = { downSince: null, offline: false }

/** One computer's step from its connection to Recent's offline mark; a short redial never shows. */
export function stepHostOffline(
  previous: HostOfflineTrack,
  input: {
    /** Null: nothing dials this computer. */
    state: ConnectionState | null
    wasConnected: boolean
    /** Won't heal by itself: pairing refused, turned off by the user, or Relay says it is off. */
    refused: boolean
    background: boolean
    resumedAt: number | null
    now: number
  }
): { next: HostOfflineTrack; recheckInMs: number | null } {
  const { now } = input
  const settled = (next: HostOfflineTrack) => ({ next, recheckInMs: null })
  if (input.state === 'connected') {
    return settled(HOST_ONLINE)
  }
  if (previous.offline) {
    return settled(previous)
  }
  if (input.refused) {
    return settled({ downSince: previous.downSince ?? now, offline: true })
  }
  // The phone's own sleep drops every socket; that says nothing about the computer.
  if (input.state === null || input.background) {
    return settled(HOST_ONLINE)
  }
  const downSince = Math.max(previous.downSince ?? now, input.resumedAt ?? 0)
  const left =
    downSince + (input.wasConnected ? CALM_STATUS_REVEAL_DELAY_MS : HOST_FIRST_DIAL_GRACE_MS) - now
  return left <= 0
    ? settled({ downSince, offline: true })
    : { next: { downSince, offline: false }, recheckInMs: left }
}
