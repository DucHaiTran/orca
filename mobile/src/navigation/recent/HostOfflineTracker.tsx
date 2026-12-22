import { useEffect, useMemo } from 'react'
import { useRpcClientContext } from '../../transport/connection/client-context'
import {
  getLastBackgroundResumeAt,
  isAppInBackground,
  subscribeAppBackgroundState
} from '../../transport/connection/socket-deadline-clock'
import type { RpcClientContextValue } from '../../transport/connection/rpc-client-context-contract'
import { resolveHostDisplay } from '../../../../src/shared/execution-host/host-display-resolution'
import { loadHosts } from '../../host-catalog/host-store'
import { classifyLegacyHostName } from '../../host-catalog/host-name-identity'
import { HOST_ONLINE, stepHostOffline, type HostOfflineTrack } from './host-offline-track'
import {
  publishOfflineHosts,
  readStoredOfflineHosts,
  setHostConnectionOwner,
  type HostNames,
  type OfflineHosts
} from './host-offline-status'
import { useRecentScreens } from './recent-screens'

function isRefused(ctx: RpcClientContextValue, hostId: string, hasClient: boolean): boolean {
  const state = ctx.getKnownState(hostId)
  const relay = ctx.getRelayHostReachability(hostId)
  return (
    state === 'auth-failed' ||
    ctx.isPairingRejected(hostId) ||
    // Known and clientless: the user pressed Disconnect.
    (state === 'disconnected' && !hasClient) ||
    relay === 'host-offline' ||
    relay === 'signed-out' ||
    relay === 'credential-refused'
  )
}

/** Watches the connections the app already holds and tells Recent, here and in the page, which computers are offline. */
export function HostOfflineTracker() {
  const ctx = useRpcClientContext()
  const recent = useRecentScreens()
  const wanted = useMemo(
    () => [...new Set(recent.map((entry) => entry.hostId))].sort().join('\n'),
    [recent]
  )

  useEffect(() => {
    setHostConnectionOwner({
      reconnect: (hostId) => void ctx.forceReconnect?.(hostId),
      check: () => {
        // A computer that lost power says nothing, and one that came back waits out the retry delay.
        for (const { client } of ctx.getAllClients()) {
          const state = client.getState()
          if (state === 'connected') {
            client.notifyForeground('network-change')
          } else if (state === 'reconnecting' || state === 'disconnected') {
            client.notifyForeground('app-resume')
          }
        }
      }
    })
    return () => setHostConnectionOwner(null)
  }, [ctx])

  useEffect(() => watchHosts(ctx, wanted ? wanted.split('\n') : []), [ctx, wanted])
  return null
}

// Kept across re-watches: a new Recent row must not restart another computer's outage.
const tracks = new Map<string, HostOfflineTrack>()
const seenConnected = new Set<string>()
let stored: OfflineHosts = {}
let names: HostNames = {}
let published = ''

async function readHostNames(): Promise<HostNames> {
  const hosts = await loadHosts()
  return Object.fromEntries(
    hosts.map((host) => {
      const identity = classifyLegacyHostName(host)
      return [
        host.id,
        resolveHostDisplay({
          name: identity.personalName ?? identity.name ?? '',
          machineName: host.lastKnownMachineName ?? null,
          platform: host.lastKnownHostPlatform ?? null,
          machine: host.lastKnownHostMachine ?? null
        }).title
      ]
    })
  )
}

function watchHosts(ctx: RpcClientContextValue, listed: readonly string[]): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null
  let stopped = false
  const step = (): void => {
    if (stopped) {
      return
    }
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
    const now = Date.now()
    const clients = new Set(ctx.getAllClients().map((entry) => entry.hostId))
    const offline: Record<string, { since: number | null }> = {}
    let recheckInMs: number | null = null
    for (const hostId of new Set([...listed, ...clients])) {
      const state = ctx.getKnownState(hostId)
      if (state === 'connected') {
        seenConnected.add(hostId)
      }
      const result = stepHostOffline(tracks.get(hostId) ?? HOST_ONLINE, {
        state,
        wasConnected: seenConnected.has(hostId),
        refused: isRefused(ctx, hostId, clients.has(hostId)),
        background: isAppInBackground(),
        resumedAt: getLastBackgroundResumeAt(),
        now
      })
      tracks.set(hostId, result.next)
      if (result.next.offline) {
        offline[hostId] = {
          since: seenConnected.has(hostId) ? result.next.downSince : (stored[hostId]?.since ?? null)
        }
      }
      if (result.recheckInMs !== null) {
        recheckInMs = Math.min(recheckInMs ?? Infinity, result.recheckInMs)
      }
    }
    const next = JSON.stringify([offline, names])
    if (next !== published) {
      published = next
      publishOfflineHosts(offline, names)
    }
    if (recheckInMs !== null) {
      timer = setTimeout(step, recheckInMs)
    }
  }
  let stops: (() => void)[] = []
  const loaded = Promise.all([readStoredOfflineHosts(), readHostNames().catch(() => names)])
  void loaded.then(([last, hostNames]) => {
    if (stopped) {
      return
    }
    if (published === '') {
      stored = last.offline
    }
    names = hostNames
    const watched = new Set<string>()
    const watch = (): void => {
      for (const hostId of [...listed, ...ctx.getAllClients().map((entry) => entry.hostId)]) {
        if (!watched.has(hostId)) {
          watched.add(hostId)
          stops.push(ctx.subscribeHostState(hostId, step))
        }
      }
      step()
    }
    stops = [ctx.subscribeAllHosts(watch), subscribeAppBackgroundState(step)]
    watch()
  })
  return () => {
    stopped = true
    if (timer) {
      clearTimeout(timer)
    }
    for (const stop of stops) {
      stop()
    }
  }
}
